import { API_URL } from "../constants/api";
import { resolveSyncTimeoutSec } from "../constants/sync";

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

const MAX_SINGLE_PUSH_BYTES = 85000;

function createTimeoutSignal(timeoutSec: number): { signal: AbortSignal; cleanup: () => void } {
    if (typeof AbortSignal !== "undefined" && typeof (AbortSignal as any).timeout === "function") {
        return { signal: (AbortSignal as any).timeout(timeoutSec * 1000), cleanup: () => {} };
    }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutSec * 1000);
    return { signal: controller.signal, cleanup: () => clearTimeout(timer) };
}

export async function fetchSyncStatus(token: string, timeoutSec?: number): Promise<SyncStatusResponse> {
    const safeTimeout = resolveSyncTimeoutSec(timeoutSec);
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

async function sendSinglePushRequest(
    token: string,
    bodyStr: string,
    safeTimeout: number
): Promise<SyncPushResponse> {
    const { signal, cleanup } = createTimeoutSignal(safeTimeout);
    try {
        const res = await fetch(`${API_URL}/api/sync/push`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: bodyStr,
            signal
        });

        const rawText = await res.text();
        let data: any = {};
        try {
            data = rawText ? JSON.parse(rawText) : {};
        } catch {
            data = {};
        }

        if (!res.ok) {
            throw new Error(data.error || `Failed to push sync batch (HTTP ${res.status}).`);
        }
        return data as SyncPushResponse;
    } catch (e: any) {
        if (e.name === "TimeoutError" || e.name === "AbortError") {
            throw new Error(`Request timed out after ${safeTimeout}s.`);
        }
        throw e;
    } finally {
        cleanup();
    }
}

export async function pushSyncBatch(token: string, payload: any, timeoutSec?: number): Promise<SyncPushResponse> {
    const safeTimeout = resolveSyncTimeoutSec(timeoutSec);
    const fullBodyStr = JSON.stringify(payload);

    if (fullBodyStr.length <= MAX_SINGLE_PUSH_BYTES || !Array.isArray(payload.notes) || payload.notes.length === 0) {
        return sendSinglePushRequest(token, fullBodyStr, safeTimeout);
    }

    const mergedTagMap: Record<string, string> = {};
    let latestServerTime = Date.now();

    // 1. Push parent metadata (settings, decks, deckOptions, tags) first
    const metaPayload: any = {};
    if (payload.settings) metaPayload.settings = payload.settings;
    if (payload.decks) metaPayload.decks = payload.decks;
    if (payload.deckOptions) metaPayload.deckOptions = payload.deckOptions;
    if (payload.tags) metaPayload.tags = payload.tags;

    if (Object.keys(metaPayload).length > 0) {
        const metaRes = await sendSinglePushRequest(token, JSON.stringify(metaPayload), safeTimeout);
        if (metaRes.serverTime) latestServerTime = metaRes.serverTime;
        if (metaRes.tagMap) Object.assign(mergedTagMap, metaRes.tagMap);
    }

    // 2. Chunk notes together with their child cards and reviewLogs
    const allCards: any[] = Array.isArray(payload.cards) ? payload.cards : [];
    const allLogs: any[] = Array.isArray(payload.reviewLogs) ? payload.reviewLogs : [];
    const sentCardIds = new Set<string>();
    const sentLogIds = new Set<string>();

    let currentNotesChunk: any[] = [];
    let currentApproxLen = 200;

    const flushNotesChunk = async (notesChunk: any[]) => {
        if (notesChunk.length === 0) return;
        const chunkNoteIds = new Set(notesChunk.map((n) => n.id));
        const remappedNotes = notesChunk.map((n) => ({
            ...n,
            tagIds: Array.isArray(n.tagIds)
                ? n.tagIds.map((tid: string) => mergedTagMap[tid] || tid)
                : []
        }));
        const chunkCards = allCards.filter((c) => chunkNoteIds.has(c.noteId));
        chunkCards.forEach((c) => sentCardIds.add(c.id));
        const chunkCardIds = new Set(chunkCards.map((c) => c.id));
        const chunkLogs = allLogs.filter((rl) => chunkCardIds.has(rl.cardId));
        chunkLogs.forEach((rl) => sentLogIds.add(rl.id));

        const subPayload: any = { notes: remappedNotes };
        if (chunkCards.length > 0) subPayload.cards = chunkCards;
        if (chunkLogs.length > 0) subPayload.reviewLogs = chunkLogs;

        const subRes = await sendSinglePushRequest(token, JSON.stringify(subPayload), safeTimeout);
        if (subRes.serverTime) latestServerTime = subRes.serverTime;
        if (subRes.tagMap) Object.assign(mergedTagMap, subRes.tagMap);
    };

    for (const note of payload.notes) {
        const noteLen = JSON.stringify(note).length;
        if (currentNotesChunk.length > 0 && currentApproxLen + noteLen > MAX_SINGLE_PUSH_BYTES - 8000) {
            await flushNotesChunk(currentNotesChunk);
            currentNotesChunk = [];
            currentApproxLen = 200;
        }
        currentNotesChunk.push(note);
        currentApproxLen += noteLen;
    }
    await flushNotesChunk(currentNotesChunk);

    // 3. Push any remaining cards or reviewLogs not attached to pushed notes
    const remainingCards = allCards.filter((c) => !sentCardIds.has(c.id));
    const remainingLogs = allLogs.filter((rl) => !sentLogIds.has(rl.id));
    if (remainingCards.length > 0 || remainingLogs.length > 0) {
        const tailPayload: any = {};
        if (remainingCards.length > 0) tailPayload.cards = remainingCards;
        if (remainingLogs.length > 0) tailPayload.reviewLogs = remainingLogs;
        const tailRes = await sendSinglePushRequest(token, JSON.stringify(tailPayload), safeTimeout);
        if (tailRes.serverTime) latestServerTime = tailRes.serverTime;
        if (tailRes.tagMap) Object.assign(mergedTagMap, tailRes.tagMap);
    }

    return {
        serverTime: latestServerTime,
        tagMap: mergedTagMap
    };
}

export async function pullSyncEntity(
    token: string,
    entity: string,
    cursor?: string,
    limit: number = 500,
    timeoutSec?: number
): Promise<SyncPullResponse> {
    const safeTimeout = resolveSyncTimeoutSec(timeoutSec);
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
