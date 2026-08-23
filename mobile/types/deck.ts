export interface Deck {
  id: string;
  title: string;
  description?: string;
  updatedAt: Date;
  isDeleted: boolean;
}
