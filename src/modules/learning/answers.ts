export function normalizeEnglishAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.!?。！？]+$/u, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function matchesEnglishAnswer(answer: string, accepted: readonly string[]): boolean {
  const normalized = normalizeEnglishAnswer(answer);
  return normalized.length > 0 && accepted.some(expected => normalizeEnglishAnswer(expected) === normalized);
}
