import { SQLiteDatabase } from "expo-sqlite";

export type CardSortOrder = "course" | "random" | "interval";

export function getRolloverTimestamp(now: Date = new Date(), rolloverHour: number = 4): number {
    const d = new Date(now);
    if (d.getHours() < rolloverHour) {
        d.setDate(d.getDate() - 1);
    }
    d.setHours(rolloverHour, 0, 0, 0);
    return d.getTime();
}

export async function getDayCutoffHours(db: SQLiteDatabase): Promise<number> {
    const row = await db.getFirstAsync<{ day_cutoff_hours: number }>(
        "SELECT day_cutoff_hours FROM app_settings WHERE id = 1"
    );
    return row?.day_cutoff_hours ?? 4;
}

export async function getCardSortOrder(db: SQLiteDatabase): Promise<CardSortOrder> {
    const row = await db.getFirstAsync<{ card_sort_order: string }>(
        "SELECT card_sort_order FROM app_settings WHERE id = 1"
    );
    const val = row?.card_sort_order;
    if (val === "random" || val === "interval") {
        return val;
    }
    return "course";
}
