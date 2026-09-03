const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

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

export async function fetchSyncStatus(token: string): Promise<SyncStatusResponse> {
    const res = await fetch(`${api_url}/api/sync/status`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to fetch sync status.");
    }
    return data;
}

export async function pushSyncBatch(token: string, payload: any): Promise<SyncPushResponse> {
    const res = await fetch(`${api_url}/api/sync/push`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify(payload)
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to push sync batch.");
    }
    return data;
}

export async function pullSyncEntity(
    token: string,
    entity: string,
    cursor?: string,
    limit: number = 500
): Promise<SyncPullResponse> {
    const params = new URLSearchParams({ entity, limit: String(limit) });
    if (cursor) {
        params.append("cursor", cursor);
    }

    const res = await fetch(`${api_url}/api/sync/pull?${params.toString()}`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || `Failed to pull ${entity}.`);
    }
    return data;
}
