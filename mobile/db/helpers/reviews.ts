import { SQLiteDatabase } from "expo-sqlite";
import * as Crypto from "expo-crypto";
import { Card } from "../../types";
import { Card as FSRSCard, Rating } from "ts-fsrs";

export async function submitReviewLocal(
  db: SQLiteDatabase,
  card: Card,
  updatedFsrsCard: FSRSCard,
  rating: Rating,
  reschedule: boolean = true,
  reviewDuration: number = 0
): Promise<void> {
  const now = Date.now();
  const logId = Crypto.randomUUID();
  const safeDuration = Math.min(Math.max(reviewDuration, 0), 60000);

  if (reschedule) {
    await db.runAsync(
      `UPDATE cards SET 
        due = ?, 
        stability = ?, 
        difficulty = ?, 
        elapsed_days = ?, 
        scheduled_days = ?, 
        reps = ?, 
        lapses = ?, 
        state = ?, 
        last_review = ?, 
        updated_at = ?,
        is_dirty = 1
      WHERE id = ?`,
      [
        updatedFsrsCard.due.getTime(),
        updatedFsrsCard.stability,
        updatedFsrsCard.difficulty,
        updatedFsrsCard.elapsed_days,
        updatedFsrsCard.scheduled_days,
        updatedFsrsCard.reps,
        updatedFsrsCard.lapses,
        updatedFsrsCard.state,
        updatedFsrsCard.last_review ? updatedFsrsCard.last_review.getTime() : null,
        now,
        card.id
      ]
    );
  }

    await db.runAsync(
        "INSERT INTO review_logs (" +
        "  id, card_id, rating, state, due, stability, difficulty, " +
        "  elapsed_days, last_elapsed_days, scheduled_days, learning_steps, review, review_duration, updated_at, is_dirty" +
        ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)",
        [
            logId,
            card.id,
            rating,
            updatedFsrsCard.state,
            updatedFsrsCard.due.getTime(),
            updatedFsrsCard.stability,
            updatedFsrsCard.difficulty,
            updatedFsrsCard.elapsed_days,
            card.elapsedDays,
            updatedFsrsCard.scheduled_days,
            (updatedFsrsCard as any).learning_steps ?? 0,
            now,
            safeDuration,
            now
        ]
    );
}
