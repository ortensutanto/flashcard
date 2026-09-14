const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

export interface SharedDeckSummary {
    id: string;
    title: string;
    downloadCount: number;
    cardCount: number;
    fileSizeMb?: number;
    likes?: number;
    dislikes?: number;
}

export interface SharedDeckCardSample {
    id: string;
    cardType: string;
    payload: any;
}

export interface SharedDeckDetail extends SharedDeckSummary {
    description: string;
    author?: string;
    sampleCards: SharedDeckCardSample[];
}

export interface SharedDeckFilter {
    query?: string;
    page?: number;
    limit?: number;
}

export async function fetchSharedDecks(
    filter: SharedDeckFilter = {},
    signal?: AbortSignal
): Promise<SharedDeckSummary[]> {
    try {
        const queryParams = new URLSearchParams();
        if (filter.query) queryParams.append("q", filter.query);
        if (filter.page) queryParams.append("page", filter.page.toString());
        if (filter.limit) queryParams.append("limit", filter.limit.toString());

        const url = `${api_url}/api/shared-decks?${queryParams.toString()}`;
        const res = await fetch(url, { signal });
        if (!res.ok) {
            throw new Error(`HTTP error ${res.status}`);
        }
        const data = await res.json();
        return data.decks || data || [];
    } catch (e: any) {
        if (e?.name === "AbortError") {
            return [];
        }
        console.warn("fetchSharedDecks network fallback:", e);
        return [];
    }
}

export async function fetchSharedDeckById(
    id: string,
    signal?: AbortSignal
): Promise<SharedDeckDetail | null> {
    try {
        const url = `${api_url}/api/shared-decks/${id}`;
        const res = await fetch(url, { signal });
        if (!res.ok) {
            throw new Error(`HTTP error ${res.status}`);
        }
        const data = await res.json();
        return data.deck || data || null;
    } catch (e: any) {
        if (e?.name === "AbortError") {
            return null;
        }
        console.warn("fetchSharedDeckById network fallback:", e);
        return null;
    }
}

export async function incrementSharedDeckDownloadCount(id: string): Promise<number | null> {
    try {
        const url = `${api_url}/api/shared-decks/${id}/download`;
        const res = await fetch(url, { method: "POST" });
        if (!res.ok) return null;
        const data = await res.json();
        return data.downloadsCount ?? null;
    } catch (e) {
        console.warn("incrementSharedDeckDownloadCount network fallback:", e);
        return null;
    }
}

export interface ReactToDeckResult {
    success: boolean;
    userReaction?: "like" | "dislike" | null;
    likes?: number;
    dislikes?: number;
}

export async function reactToSharedDeck(
    id: string,
    reaction: "like" | "dislike",
    token?: string
): Promise<ReactToDeckResult> {
    try {
        const url = `${api_url}/api/shared-decks/${id}/react`;
        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ reaction })
        });
        if (!res.ok) {
            return { success: false };
        }
        const data = await res.json();
        return {
            success: true,
            userReaction: data.userReaction ?? null,
            likes: data.likes,
            dislikes: data.dislikes
        };
    } catch (e) {
        console.warn("reactToSharedDeck network fallback:", e);
        return { success: false };
    }
}
