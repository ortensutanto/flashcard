import { API_URL } from "../constants/api";

export interface SyncEntityStatus {
    cloudCount: number;
    cloudLatestUpdatedAt: number;
}

export interface SyncStatusResponse {
    serverTime: number;
    entities: {
        cards: SyncEntityStatus;
        reviewLogs: SyncEntityStatus;
        decks: SyncEntityStatus;
        notes: SyncEntityStatus;
        deckOptions: SyncEntityStatus;
        settings: SyncEntityStatus;
        tags: SyncEntityStatus;
    };
}

export interface SyncPushResponse {
    serverTime: number;
    tagMap: Record<string, string>;
}

export interface SyncPullResponse {
    serverTime: number;
    nextCursor: string;
    done: boolean;
    rows: any[];
}

function createTimeoutSignal(timeoutSec: number): { signal: AbortSignal; cleanup: () => void } {
    if (typeof AbortSignal !== "undefined" && typeof (AbortSignal as any).timeout === "function") {
        return { signal: (AbortSignal as any).timeout(timeoutSec * 1000), cleanup: () => {} };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutSec * 1000);
    return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}

export async function fetchSyncStatus(token: string, timeoutSec: number = 300): Promise<SyncStatusResponse> {
    const safeTimeout = (!timeoutSec || timeoutSec < 120) ? 300 : timeoutSec;
    const { signal, cleanup } = createTimeoutSignal(safeTimeout);
    try {
        const res = await fetch(`${API_URL}/api/sync/status`, {
            headers: { Authorization: `Bearer ${token}` },
            signal
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || "Failed to fetch sync status.");
        }
        return data;
    } catch (e: any) {
        if (e.name === "TimeoutError" || e.name === "AbortError") {
            throw new Error(`Request timed out after ${safeTimeout}s.`);
        }
        throw e;
    } finally {
        cleanup();
    }
}

export async function pushSyncBatch(token: string, payload: any, timeoutSec: number = 300): Promise<SyncPushResponse> {
    const safeTimeout = (!timeoutSec || timeoutSec < 120) ? 300 : timeoutSec;
    const { signal, cleanup } = createTimeoutSignal(safeTimeout);
    try {
        const res = await fetch(`${API_URL}/api/sync/push`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify(payload),
            signal
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || "Failed to push sync batch.");
        }
        return data;
    } catch (e: any) {
        if (e.name === "TimeoutError" || e.name === "AbortError") {
            throw new Error(`Request timed out after ${safeTimeout}s.`);
        }
        throw e;
    } finally {
        cleanup();
    }
}

export async function pullSyncEntity(
    token: string,
    entity: string,
    cursor?: string,
    limit: number = 500,
    timeoutSec: number = 300
): Promise<SyncPullResponse> {
    const safeTimeout = (!timeoutSec || timeoutSec < 120) ? 300 : timeoutSec;
    const params = new URLSearchParams({ entity, limit: String(limit) });
    if (cursor) {
        params.append("cursor", cursor);
    }

    const { signal, cleanup } = createTimeoutSignal(safeTimeout);
    try {
        const res = await fetch(`${API_URL}/api/sync/pull?${params.toString()}`, {
            headers: { Authorization: `Bearer ${token}` },
            signal
        });

        const data = await res.json();
        if (!res.ok) {
            throw new Error(data.error || `Failed to pull ${entity}.`);
        }
        return data;
    } catch (e: any) {
        if (e.name === "TimeoutError" || e.name === "AbortError") {
            throw new Error(`Request timed out after ${safeTimeout}s.`);
        }
        throw e;
    } finally {
        cleanup();
    }
}
