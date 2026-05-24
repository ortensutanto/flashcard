export interface DeckRow {
  id: string;
  title: string;
  updated_at: number;
  is_deleted: number;
}

export interface CardRow {
  id: string;
  deck_id: string;
  card_type: 'Question and Answer' | 'Cloze Deletion' | 'Image Occlusion';
  active_cloze_index: number;
  payload: string;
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
  scheduled_days: number;
  review: number;
  updated_at: number;
}
