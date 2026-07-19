import { SQLiteDatabase } from 'expo-sqlite';
import { Card } from '../../types';
import { Card as FSRSCard, Rating } from 'ts-fsrs';

function generateUUID(): string {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export async function submitReviewLocal(
  db: SQLiteDatabase,
  card: Card,
  updatedFsrsCard: FSRSCard,
  rating: Rating
): Promise<void> {
  const now = Date.now();
  const logId = generateUUID();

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
      updated_at = ? 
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

    await db.runAsync(
        "INSERT INTO review_logs (" +
        "  id, card_id, rating, state, due, stability, difficulty, " +
        "  elapsed_days, last_elapsed_days, scheduled_days, learning_steps, review, updated_at" +
        ") VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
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
            now
        ]
    );
}
