
export type EventBudgetSummary = {
  eventId: string;
  total: number;
  byCategory: Record<string, number>;
  /** occurrenceId -> total of that date */
  byOccurrence: Record<string, number>;
  /** occurrenceId -> number of items bought that date */
  itemsByOccurrence: Record<string, number>;
  items: Array<{ itemId: string; categoryId: string; sessionCount: number; lineTotal: number }>;
};
