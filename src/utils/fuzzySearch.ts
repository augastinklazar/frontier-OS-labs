/**
 * Fast deterministic fuzzy subsequence scorer for Arthur's Ledger command & bounty search.
 * Rewards consecutive matches, word-boundary starts, and tighter matches.
 * Returns null if the query is not a subsequence of the candidate text.
 */
export function fuzzyScore(query: string, candidate: string): number | null {
  const q = query.trim().toLowerCase();
  if (!q) return 0;

  const text = candidate.toLowerCase();
  let qi = 0;
  let score = 0;
  let consecutive = 0;
  let lastMatchIdx = -1;

  for (let ti = 0; ti < text.length && qi < q.length; ti++) {
    if (text[ti] === q[qi]) {
      // Bonus for matching at start or right after word separator
      const isBoundary =
        ti === 0 || text[ti - 1] === ' ' || text[ti - 1] === '-' || text[ti - 1] === '_' || text[ti - 1] === ':';
      if (isBoundary) {
        score += 14;
      }

      if (lastMatchIdx === ti - 1) {
        consecutive += 1;
        score += 10 + consecutive * 4;
      } else {
        consecutive = 0;
        score += 5;
      }

      // Slight penalty for spread-out matches
      if (lastMatchIdx >= 0) {
        score -= Math.min(4, ti - lastMatchIdx - 1);
      }

      lastMatchIdx = ti;
      qi += 1;
    }
  }

  if (qi < q.length) return null;

  // Prefer shorter/exact matches when scores tie
  score += Math.max(0, 12 - Math.abs(text.length - q.length) * 0.25);
  return score;
}

export function filterFuzzyItems<T>(
  items: T[],
  query: string,
  getText: (item: T) => string,
): T[] {
  const trimmed = query.trim();
  if (!trimmed) return items;

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of items) {
    const s = fuzzyScore(trimmed, getText(item));
    if (s !== null) {
      scored.push({ item, score: s });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.map((entry) => entry.item);
}
