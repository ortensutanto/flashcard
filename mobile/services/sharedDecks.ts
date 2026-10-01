import { API_URL } from "../constants/api";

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
    userReaction?: "like" | "dislike" | null;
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

        const url = `${API_URL}/api/shared-decks?${queryParams.toString()}`;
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
    token?: string,
    signal?: AbortSignal
): Promise<SharedDeckDetail | null> {
    try {
        const url = `${API_URL}/api/shared-decks/${id}`;
        const res = await fetch(url, {
            signal,
            headers: {
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            }
        });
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
        const url = `${API_URL}/api/shared-decks/${id}/download`;
        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: "{}"
        });
        if (!res.ok) return null;
        const data = await res.json();
        return data.downloadsCount ?? null;
    } catch (e) {
        console.warn("incrementSharedDeckDownloadCount network fallback:", e);
        return null;
    }
}

export interface PublishSharedDeckInput {
    title: string;
    description: string;
    cards: SharedDeckCardSample[];
    token: string;
    force?: boolean;
}

export interface PublishSharedDeckResult {
    success: boolean;
    deckId?: string;
    existingDeckId?: string;
    existingTitle?: string;
    error?: string;
}

export async function publishSharedDeck(input: PublishSharedDeckInput): Promise<PublishSharedDeckResult> {
    try {
        const res = await fetch(`${API_URL}/api/shared-decks`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${input.token}`
            },
            body: JSON.stringify({
                title: input.title,
                description: input.description,
                cards: input.cards,
                force: Boolean(input.force)
            })
        });

        const data = await res.json().catch(() => ({}));

        if (res.status === 409) {
            return {
                success: false,
                existingDeckId: data.existingDeckId,
                existingTitle: data.existingTitle,
                error: data.error
            };
        }

        if (!res.ok) {
            return { success: false, error: data.error || `Server error (${res.status})` };
        }

        return { success: true, deckId: data.deck?.id };
    } catch (e: any) {
        console.warn("publishSharedDeck network fallback:", e);
        return { success: false, error: e?.message || "Network request failed" };
    }
}

export async function updateSharedDeckMetadata(
    id: string,
    title: string,
    description: string,
    token: string
): Promise<{ success: boolean; error?: string }> {
    try {
        const res = await fetch(`${API_URL}/api/shared-decks/${id}`, {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({ title, description })
        });

        const data = await res.json().catch(() => ({}));

        if (!res.ok) {
            return { success: false, error: data.error || `Server error (${res.status})` };
        }

        return { success: true };
    } catch (e: any) {
        console.warn("updateSharedDeckMetadata network fallback:", e);
        return { success: false, error: e?.message || "Network request failed" };
    }
}

export interface ReactToDeckResult {
    success: boolean;
    error?: string;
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
        const url = `${API_URL}/api/shared-decks/${id}/react`;
        const res = await fetch(url, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: JSON.stringify({ reaction })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
            return {
                success: false,
                error: data.error || `Server error (${res.status})`
            };
        }
        return {
            success: true,
            userReaction: data.userReaction ?? null,
            likes: data.likes,
            dislikes: data.dislikes
        };
    } catch (e: any) {
        console.warn("reactToSharedDeck network fallback:", e);
        return { success: false, error: e?.message || "Network request failed" };
    }
}
