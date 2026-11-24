import glossary from "./grammar-glossary.json";
export interface QuestionWord {
  word: string;
  meaning: string | null;
}
/** Preserve written forms and order; only normalize lookup and remove repeats. */
export function validQuestionMeanings(prompt: string, value: unknown): value is Record<string, string> | undefined {
  if (value === undefined) return true;
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const tokens = new Set((prompt.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? []).map(word => word.toLowerCase()));
  return Object.entries(value).every(([key, meaning]) => tokens.has(key) && typeof meaning === "string" && meaning.trim().length > 0 && meaning.length <= 200);
}
export function questionWords(prompt: string, meanings?: Record<string, string>): QuestionWord[] {
  const seen = new Set<string>();
  return (prompt.match(/[A-Za-z]+(?:'[A-Za-z]+)?/g) ?? []).flatMap((word) => {
    const key = word.toLowerCase();
    if (seen.has(key)) return [];
    seen.add(key);
    return [{ word, meaning: meanings && Object.hasOwn(meanings, key) ? meanings[key] : Object.hasOwn(glossary, key) ? glossary[key as keyof typeof glossary] : null }];
  });
}
