export type CardMode = 'Question and Answer' | 'Cloze Deletion' | 'Image Occlusion';

export interface OcclusionBox {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
  label?: string;
}

export interface QnaPayload {
  front: string;
  back: string;
}

export interface ClozePayload {
  text: string;
}

export interface ImageOcclusionPayload {
  imageUri: string;
  imageWidth: number;
  imageHeight: number;
  boxes: OcclusionBox[];
}

export type CardPayload = QnaPayload | ClozePayload | ImageOcclusionPayload;

export interface Card {
  id: string;
  noteId: string;
  deckId: string;
  cardType: CardMode;
  activeClozeIndex: number;
  payload: CardPayload;
  tags?: string;
  due: Date;
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  state: number;
  lastReview?: Date;
  updatedAt: Date;
  isDeleted: boolean;
  learningSteps?: number;
}
