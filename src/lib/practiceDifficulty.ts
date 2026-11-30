export const PRACTICE_LEVELS = [1, 2, 3, 4, 5] as const;

export type PracticeLevel = (typeof PRACTICE_LEVELS)[number];
export type PracticeDifficulty = 'all' | PracticeLevel;

export function matchesPracticeDifficulty(level: PracticeLevel, filter: PracticeDifficulty): boolean {
  return filter === 'all' || level === filter;
}

const SAT_PRACTICE_LEVELS: Readonly<Partial<Record<number, PracticeLevel>>> = {
  1: 1,
  2: 2,
  3: 3,
  4: 3,
  5: 3,
  6: 4,
  7: 5,
};

export function satPracticeLevel(question: { difficulty: string; practiceBand?: number }): PracticeLevel {
  const bandLevel = question.practiceBand == null ? undefined : SAT_PRACTICE_LEVELS[question.practiceBand];
  if (bandLevel !== undefined) return bandLevel;

  // Older items only carry an easy/medium/hard tag; don't infer an extreme from it.
  if (question.difficulty.toLowerCase() === 'easy') return 2;
  if (question.difficulty.toLowerCase() === 'hard') return 4;
  return 3;
}
