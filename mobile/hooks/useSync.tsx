import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { useSQLiteContext } from "expo-sqlite";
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
    syncNow: () => Promise<void>;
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
    importUpdates: async () => {},
    refreshStatus: async () => {}
});

export const SyncProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const db = useSQLiteContext();
    const { settings } = useAppSettings();

    const [syncState, setSyncState] = useState<SyncStatusState>("idle");
    const [pendingCounts, setPendingCounts] = useState<PendingUploadCounts>(defaultPending);
    const [cloudUpdatesCount, setCloudUpdatesCount] = useState<number>(0);
    const [lastSyncAt, setLastSyncAt] = useState<number | null>(null);
    const [lastError, setLastError] = useState<string | null>(null);
    const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);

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
                    const cloudStatus = await fetchSyncStatus(settings.authToken);
                    const cloudUpdates = await getCloudUpdatesCount(db, cloudStatus);
                    setCloudUpdatesCount(cloudUpdates);
                } catch (e) {}
            } else {
                setCloudUpdatesCount(0);
            }
        } catch (e) {}
    }, [db, settings.authToken]);

    useEffect(() => {
        refreshStatus();
    }, [refreshStatus]);

    const syncNow = async () => {
        if (!settings.authToken) {
            return;
        }

        setSyncState("syncing");
        setLastError(null);

        try {
            await executeFullSync(db, settings.authToken);
            setSyncState("idle");
            await refreshStatus();
        } catch (e: any) {
            setSyncState("error");
            setLastError(e.message || "Sync failed");
            await refreshStatus();
        }
    };

    const importUpdates = async () => {
        if (!settings.authToken) {
            return;
        }

        setSyncState("syncing");
        setLastError(null);

        try {
            await runSyncPull(db, settings.authToken);
            setSyncState("idle");
            await refreshStatus();
        } catch (e: any) {
            setSyncState("error");
            setLastError(e.message || "Import failed");
            await refreshStatus();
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
                importUpdates,
                refreshStatus
            }}
        >
            {children}
        </SyncContext.Provider>
    );
};

export const useSync = () => useContext(SyncContext);
