export interface AppSettingsRow {
  id: number;
  interface_language: string;
  ai_assistant_enabled: number;
  study_reminder_enabled: number;
  study_reminder_time: string;
  daily_goal_cards: number;
  achievement_badges: string | null;
  theme: string;
  text_size: number;
  updated_at: number;
}

export interface DeckRow {
  id: string;
  title: string;
  updated_at: number;
  is_deleted: number;
}

export interface DeckOptionsRow {
  deck_id: string;
  new_cards_per_day: number;
  reviews_per_day: number;
  new_cards_ignore_review_limit: number;
  updated_at: number;
  is_deleted: number;
}

export interface NoteRow {
    id: string;
    deck_id: string;
    card_type: "Question and Answer" | "Cloze Deletion" | "Image Occlusion";
    payload: string;
    tags: string | null;
    updated_at: number;
    is_deleted: number;
}

export interface CardRow {
    id: string;
    note_id: string;
    active_cloze_index: number;
    due: number;
    stability: number;
    difficulty: number;
    elapsed_days: number;
    scheduled_days: number;
    reps: number;
    lapses: number;
    state: number;
    last_review: number | null;
    updated_at: number;
    is_deleted: number;
}

export interface ReviewLogRow {
  id: string;
  card_id: string;
  rating: number;
  state: number;
  due: number;
  stability: number;
  difficulty: number;
  elapsed_days: number;
  last_elapsed_days: number;
  scheduled_days: number;
  learning_steps: number;
  review: number;
  updated_at: number;
}
