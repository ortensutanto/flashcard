export const MIN_SYNC_TIMEOUT_SEC = 30;

const FALLBACK_SYNC_TIMEOUT_SEC = 300;

export const DEFAULT_SYNC_TIMEOUT_SEC = (() => {
    const raw = Number(process.env.EXPO_PUBLIC_SYNC_TIMEOUT_SEC);
    return Number.isFinite(raw) && raw >= MIN_SYNC_TIMEOUT_SEC ? raw : FALLBACK_SYNC_TIMEOUT_SEC;
})();

export function resolveSyncTimeoutSec(timeoutSec?: number | null): number {
    if (!timeoutSec || timeoutSec < MIN_SYNC_TIMEOUT_SEC) {
        return DEFAULT_SYNC_TIMEOUT_SEC;
    }
    return timeoutSec;
}
