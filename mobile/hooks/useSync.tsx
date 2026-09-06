import React, { createContext, useContext, useEffect, useState, useCallback, useRef } from "react";
import { AppState, Alert } from "react-native";
import { useSQLiteContext } from "expo-sqlite";
import * as Network from "expo-network";
import { useAppSettings } from "../db/helpers/app-settings-context";
import {
    getPendingUploadCounts,
    getCloudUpdatesCount,
    executeFullSync,
    runSyncPull,
    PendingUploadCounts
} from "../db/helpers/sync";
import { fetchSyncStatus } from "../services/sync";

export type SyncStatusState = "idle" | "syncing" | "error";

interface SyncContextValue {
    syncState: SyncStatusState;
    pendingCounts: PendingUploadCounts;
    cloudUpdatesCount: number;
    lastSyncAt: number | null;
    lastError: string | null;
    isPanelOpen: boolean;
    setIsPanelOpen: (open: boolean) => void;
    syncNow: (isAuto?: boolean) => Promise<void>;
    triggerAutoSync: () => Promise<void>;
    importUpdates: () => Promise<void>;
    refreshStatus: () => Promise<void>;
}

const defaultPending: PendingUploadCounts = {
    cards: 0,
    reviewLogs: 0,
    decks: 0,
    notes: 0,
    total: 0
};

const SyncContext = createContext<SyncContextValue>({
    syncState: "idle",
    pendingCounts: defaultPending,
    cloudUpdatesCount: 0,
    lastSyncAt: null,
    lastError: null,
    isPanelOpen: false,
    setIsPanelOpen: () => {},
    syncNow: async () => {},
    triggerAutoSync: async () => {},
    importUpdates: async () => {},
    refreshStatus: async () => {}
});

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const db = useSQLiteContext();
    const { settings, t } = useAppSettings();

    const [syncState, setSyncState] = useState<SyncStatusState>("idle");
    const [pendingCounts, setPendingCounts] = useState<PendingUploadCounts>(defaultPending);
    const [cloudUpdatesCount, setCloudUpdatesCount] = useState<number>(0);
    const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
    const [lastError, setLastError] = useState<string | null>(null);
    const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);

    const isSyncingRef = useRef(false);
    const isInitialMountRef = useRef(true);

    const refreshStatus = useCallback(async () => {
        try {
            const counts = await getPendingUploadCounts(db);
            setPendingCounts(counts);

            const stateRow = await db.getFirstAsync<{ last_sync_at: number; last_error: string }>(
                "SELECT last_sync_at, last_error FROM sync_state ORDER BY last_sync_at DESC LIMIT 1"
            );
            if (stateRow?.last_sync_at) {
                setLastSyncAt(stateRow.last_sync_at);
            }
            if (stateRow?.last_error) {
                setLastError(stateRow.last_error);
            }

            if (settings.authToken) {
                try {
                    const cloudStatus = await fetchSyncStatus(settings.authToken, settings.networkTimeoutSec);
                    const cloudUpdates = await getCloudUpdatesCount(db, cloudStatus);
                    setCloudUpdatesCount(cloudUpdates);
                } catch (e) {}
            } else {
                setCloudUpdatesCount(0);
            }
        } catch (e) {}
    }, [db, settings.authToken, settings.networkTimeoutSec]);

    useEffect(() => {
        refreshStatus();
    }, [refreshStatus]);

    const syncNow = useCallback(async (isAuto: boolean = false) => {
        if (!settings.authToken) {
            return;
        }

        if (isSyncingRef.current) {
            return;
        }

        try {
            const netState = await Network.getNetworkStateAsync();
            if (!netState.isConnected || netState.isInternetReachable === false) {
                if (!isAuto) {
                    Alert.alert(t("sync.title"), t("sync.offline_warning"));
                }
                return;
            }

            if (!settings.syncMetered && netState.type === Network.NetworkStateType.CELLULAR) {
                if (!isAuto) {
                    Alert.alert(t("sync.title"), t("sync.metered_warning"));
                }
                return;
            }
        } catch (e) {
            if (!isAuto) {
                Alert.alert(t("sync.title"), t("sync.offline_warning"));
            }
            return;
        }

        isSyncingRef.current = true;
        setSyncState("syncing");
        setLastError(null);

        try {
            await executeFullSync(db, settings.authToken, settings.networkTimeoutSec);
            setSyncState("idle");
            await refreshStatus();
        } catch (e: any) {
            setSyncState("error");
            setLastError(e.message || "Sync failed");
            await refreshStatus();
        } finally {
            isSyncingRef.current = false;
        }
    }, [db, settings.authToken, settings.syncMetered, settings.networkTimeoutSec, refreshStatus, t]);

    const triggerAutoSync = useCallback(async () => {
        if (settings.autoSync && settings.authToken) {
            await syncNow(true);
        }
    }, [settings.autoSync, settings.authToken, syncNow]);

    useEffect(() => {
        const subscription = AppState.addEventListener("change", (nextAppState) => {
            if (nextAppState === "active") {
                if (isInitialMountRef.current) {
                    isInitialMountRef.current = false;
                    return;
                }
                if (settings.autoSync && settings.authToken) {
                    syncNow(true);
                }
            }
        });

        const timer = setTimeout(() => {
            isInitialMountRef.current = false;
        }, 1000);

        return () => {
            subscription.remove();
            clearTimeout(timer);
        };
    }, [settings.autoSync, settings.authToken, syncNow]);

    const importUpdates = async () => {
        if (!settings.authToken) {
            return;
        }

        if (isSyncingRef.current) {
            return;
        }

        isSyncingRef.current = true;
        setSyncState("syncing");
        setLastError(null);

        try {
            await runSyncPull(db, settings.authToken, settings.networkTimeoutSec);
            setSyncState("idle");
            await refreshStatus();
        } catch (e: any) {
            setSyncState("error");
            setLastError(e.message || "Import failed");
            await refreshStatus();
        } finally {
            isSyncingRef.current = false;
        }
    };

    return (
        <SyncContext.Provider
            value={{
                syncState,
                pendingCounts,
                cloudUpdatesCount,
                lastSyncAt,
                lastError,
                isPanelOpen,
                setIsPanelOpen,
                syncNow,
                triggerAutoSync,
                importUpdates,
                refreshStatus
            }}
        >
            {children}
        </SyncContext.Provider>
    );
};

export const useSync = () => useContext(SyncContext);
