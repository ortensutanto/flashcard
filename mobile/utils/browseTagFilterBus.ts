export interface BrowseTagFilterPayload {
    selected: string[];
    matchAll: boolean;
}

let pendingFilter: BrowseTagFilterPayload | null = null;

export function setPendingBrowseTagFilter(payload: BrowseTagFilterPayload): void {
    pendingFilter = {
        selected: [...payload.selected],
        matchAll: Boolean(payload.matchAll)
    };
}

export function consumePendingBrowseTagFilter(): BrowseTagFilterPayload | null {
    const current = pendingFilter;
    pendingFilter = null;
    return current;
}
