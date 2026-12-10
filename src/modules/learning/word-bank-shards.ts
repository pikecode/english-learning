import { wordChunkId, type WordBankFilter, type WordBankState } from "./word-bank-meta";

export interface WordBankCatalogItem {
  id: string;
  term: string;
  meaning: string;
  group: string;
}

export interface WordBankCatalog {
  groups: string[];
  entries: WordBankCatalogItem[];
}

let catalogCache: WordBankCatalog | null = null;
let catalogInflight: Promise<WordBankCatalog> | null = null;

export async function loadWordBankCatalog(): Promise<WordBankCatalog> {
  if (catalogCache) return catalogCache;
  if (!catalogInflight) {
    catalogInflight = fetch("/data/word-bank/catalog.json")
      .then((response) => {
        if (!response.ok) throw new Error(`词卡目录加载失败（${response.status}）`);
        return response.json() as Promise<{
          groups: string[];
          entries: [string, string, string, string][];
        }>;
      })
      .then((raw) => {
        const parsed: WordBankCatalog = {
          groups: raw.groups,
          entries: raw.entries.map(([id, term, meaning, group]) => ({
            id,
            term,
            meaning,
            group,
          })),
        };
        catalogCache = parsed;
        catalogInflight = null;
        return parsed;
      })
      .catch((error) => {
        catalogInflight = null;
        throw error;
      });
  }
  return catalogInflight;
}

export function filterCatalogEntries(
  catalog: WordBankCatalog,
  state: WordBankState,
  now: number,
  filter: WordBankFilter,
  group = "",
  query = "",
): WordBankCatalogItem[] {
  const search = query.trim().toLowerCase();
  return catalog.entries.filter((entry) => {
    const evidence = state.entries[entry.id];
    if (group && entry.group !== group) return false;
    if (search && !`${entry.term} ${entry.meaning}`.toLowerCase().includes(search))
      return false;
    switch (filter) {
      case "unseen":
        return !evidence;
      case "working":
        return Boolean(evidence && evidence[2] < 3);
      case "consolidated":
        return evidence?.[2] === 3;
      case "due":
        return Boolean(evidence && evidence[1] <= now);
      default:
        return true;
    }
  });
}

export interface WordBankSentence {
  en: string;
  zh: string;
  chunks: { en: string; zh: string }[];
}

export interface WordBankEntry {
  id: string;
  sourceEntryId: string;
  term: string;
  meaning: string;
  group: string;
  foundation: boolean;
  acceptedSpellings: string[];
  caseSensitive?: boolean;
  usageNote?: string;
  capitalizationNote?: string;
  caseInstruction?: string;
  sentences: WordBankSentence[];
}

const chunkCache = new Map<number, WordBankEntry[]>();
const inflight = new Map<number, Promise<WordBankEntry[]>>();

async function fetchChunk(chunkIndex: number): Promise<WordBankEntry[]> {
  const cached = chunkCache.get(chunkIndex);
  if (cached) return cached;
  let pending = inflight.get(chunkIndex);
  if (!pending) {
    const url = `/data/word-bank/chunk-${String(chunkIndex).padStart(2, "0")}.json`;
    pending = fetch(url)
      .then((response) => {
        if (!response.ok) throw new Error(`词卡数据加载失败（${response.status}）`);
        return response.json() as Promise<WordBankEntry[]>;
      })
      .then((entries) => {
        chunkCache.set(chunkIndex, entries);
        inflight.delete(chunkIndex);
        return entries;
      })
      .catch((error) => {
        inflight.delete(chunkIndex);
        throw error;
      });
    inflight.set(chunkIndex, pending);
  }
  return pending;
}

export async function loadShardedWordEntries(ids: readonly string[]): Promise<{
  entries: WordBankEntry[];
  pool: WordBankEntry[];
}> {
  const chunkIds = [...new Set(ids.map(wordChunkId).filter((c) => c >= 0))];
  const chunks = await Promise.all(chunkIds.map(fetchChunk));
  const pool = chunks.flat();
  const byId = new Map(pool.map((entry) => [entry.id, entry]));
  const entries = ids.flatMap((id) => {
    const item = byId.get(id);
    return item ? [item] : [];
  });
  return { entries, pool };
}

export function shardSpelling(entry: WordBankEntry, answer: string): boolean {
  const normalize = (value: string) =>
    value.trim().replace(/[‘’]/g, "'").replace(/\s+/g, " ");
  return entry.acceptedSpellings.some((spelling) =>
    entry.caseSensitive
      ? normalize(answer) === normalize(spelling)
      : normalize(answer).toLowerCase() === normalize(spelling).toLowerCase(),
  );
}

export function shardSpellingContext(entry: WordBankEntry) {
  const expression = new RegExp(
    `(?<![A-Za-z0-9_])${entry.term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![A-Za-z0-9_])`,
    "i",
  );
  const sentence = entry.sentences.find((item) => expression.test(item.en));
  return sentence
    ? { en: sentence.en.replace(expression, "____"), zh: sentence.zh }
    : null;
}

export function shardSpellingHint(entry: WordBankEntry): string {
  const lengths = [
    ...new Set(
      entry.acceptedSpellings.map(
        (spelling) => (spelling.match(/[a-z]/gi) ?? []).length,
      ),
    ),
  ].sort((a, b) => a - b);
  const initials = [
    ...new Set(entry.acceptedSpellings.map((spelling) => spelling[0])),
  ].join(" / ");
  return `填写这张词卡的单词，${lengths.length > 1 ? "可接受拼写分别有" : "共"} ${lengths.join("、")} 个字母。${lengths.some((length) => length > 1) ? `首字母提示：${initials}` : ""}${entry.term.includes("-") ? "词中保留连字符。" : ""}${entry.term.includes("'") ? "词中保留撇号。" : ""}${entry.term.includes(" ") ? `本词组有 ${entry.term.split(/\s+/).length} 个词，保留词间空格。` : ""}`;
}

export function shardSpellingInstruction(entry: WordBankEntry): string {
  return entry.caseSensitive
    ? entry.caseInstruction ?? "写出这个词的英语拼写。"
    : entry.term.includes(".")
      ? "填写这个缩写，保留点号。"
      : "写出这个词的英语拼写。";
}

export function shardMeaningChoices(
  entry: WordBankEntry,
  pool: readonly WordBankEntry[],
): string[] {
  const senses = (meaning: string) =>
    meaning
      .replace(/（[^）]*）|\([^)]*\)/g, "")
      .split(/[；;、，,]/)
      .map((sense) => sense.trim())
      .filter(Boolean);
  const correct = senses(entry.meaning);
  const alternatives = [
    ...new Set(
      pool
        .filter((item) => item.id !== entry.id)
        .sort((a, b) => Number(b.group === entry.group) - Number(a.group === entry.group))
        .filter((item) => !senses(item.meaning).some((sense) => correct.includes(sense)))
        .map((item) => item.meaning),
    ),
  ];
  return [entry.meaning, ...alternatives.slice(0, 2)].sort((a, b) =>
    a.localeCompare(b, "zh-CN"),
  );
}

export type WordOutcome = "learned" | "independent" | "assisted" | "needsPractice";
export interface SavedWordStep {
  eventId: string;
  wordId: string;
  outcome: WordOutcome;
  mode: "learn" | "meaning" | "spelling";
}

const wordOutcomeLabels: Record<WordOutcome, string> = {
  learned: "已认读",
  independent: "独立答对",
  assisted: "借助帮助",
  needsPractice: "下次再练",
};

export function shardRoundFeedback(
  steps: SavedWordStep[],
  entriesById: ReadonlyMap<string, WordBankEntry>,
) {
  const seen = new Set<string>();
  const counts = { learned: 0, independent: 0, assisted: 0, needsPractice: 0 };
  const cards = steps.flatMap((step) => {
    const entry = entriesById.get(step.wordId);
    if (!entry || seen.has(step.eventId)) return [];
    seen.add(step.eventId);
    counts[step.outcome]++;
    return [
      {
        ...step,
        term: entry.term,
        meaning: entry.meaning,
        label: wordOutcomeLabels[step.outcome],
      },
    ];
  });
  const recognition =
    counts.independent > 0
      ? "我能独立完成词卡检查了"
      : counts.assisted > 0
        ? "我能借助帮助继续学下去"
        : counts.needsPractice > 0
          ? "我知道接下来要巩固哪些词了"
          : "我完成了这一小步";
  return { cards, counts, recognition };
}
