import { emptySentenceState, mergeSentenceStates, readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey, sentenceRowKey } from "../learning/sentence-expression-evidence";
import { readStateStrict, attemptFact, type State } from "../learning/progress";
import { confidenceFact } from "../learning/grammar-confidence";
import { mergeSnapshots, sameData } from "./sync-merge";
import { learningChangeEvent } from "./learning-store";

const key = "english-learning-v1";
export const grammarRestoreEpochKey = "english-grammar-restore-epoch-v1";
interface Row { raw: string | null; epoch: string; }

// localStorage remains the compatible export/UI mirror. A readwrite transaction,
// rather than a renderer's cached mirror, owns the read-modify-write operation.
function reconcile(stored: string | null, mirror: string | null): State {
  const canonical = readStateStrict(stored), local = readStateStrict(mirror);
  const facts = (state: State) => ({
    attempts: Object.fromEntries(state.attempts.map(a => [a.id, attemptFact(a)])),
    confidence: Object.fromEntries((state.reviewConfidence ?? []).map(a => [a[0], confidenceFact(a)])),
    versions: state.questionVersions ?? {},
  });
  const left = facts(local), right = facts(canonical);
  const subset = (a: Record<string, unknown>, b: Record<string, unknown>) => Object.entries(a).every(([id, value]) => Object.hasOwn(b, id) && sameData(value, b[id]));
  // Preserve metadata-only edits from existing clients, including due dates.
  if (sameData(left, right)) return local;
  if (subset(left.attempts, right.attempts) && subset(left.confidence, right.confidence) && subset(left.versions, right.versions)) return canonical;
  return readStateStrict(mergeSnapshots({}, { [key]: JSON.stringify(local) }, { [key]: JSON.stringify(canonical) })[key]!);
}

export async function openLearningDatabase(signal: AbortSignal): Promise<IDBDatabase> {
  if (!globalThis.indexedDB) throw new Error("浏览器暂时无法可靠保存学习记录。");
  return await new Promise<IDBDatabase>((resolve, reject) => {
    let rejected = false;
    const cancel = () => { rejected = true; reject(signal.reason); };
    signal.addEventListener("abort", cancel, { once: true });
    const request = indexedDB.open("english-learning-grammar-v1", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("owners");
    request.onsuccess = () => { signal.removeEventListener("abort", cancel); if (rejected || signal.aborted) { request.result.close(); reject(signal.reason); } else { request.result.onversionchange = () => request.result.close(); resolve(request.result); } };
    request.onerror = () => { signal.removeEventListener("abort", cancel); reject(request.error); };
    request.onblocked = () => { rejected = true; signal.removeEventListener("abort", cancel); reject(new Error("专项数据库正在被其他页面使用。")); };
  });
}

export async function commitGrammar(owner: string, change: (state: State) => State, active: () => boolean, signal: AbortSignal, replacement?: { epoch: string; raw: string | null; prepare: (previous: string | null, previousSentence?: string | null, nextSentence?: string | null) => void; expected?: string | null; sentence?: { raw: string | null; expected?: string | null; preserveProfile?: boolean } }): Promise<State> {
  if (!globalThis.indexedDB) throw new Error("浏览器暂时无法可靠保存专项记录。");
  const db = await openLearningDatabase(signal);
  try {
    return await new Promise<State>((resolve, reject) => {
      const tx = db.transaction("owners", "readwrite");
      const store = tx.objectStore("owners");
      let next: State, failure: unknown, mirrored = false, rollback: string | null = null;
      const abort = () => { failure = signal.reason ?? new Error("专项保存已取消。"); try { tx.abort(); } catch {} };
      signal.addEventListener("abort", abort, { once: true });
      tx.oncomplete = () => { signal.removeEventListener("abort", abort); globalThis.window?.dispatchEvent(new Event(learningChangeEvent)); resolve(next); };
      tx.onabort = () => {
        signal.removeEventListener("abort", abort);
        if (mirrored && active()) {
          try { if (rollback === null) localStorage.removeItem(key); else localStorage.setItem(key, rollback); globalThis.window?.dispatchEvent(new Event(learningChangeEvent)); } catch { /* Original committed database row is retained. */ }
        }
        reject(failure ?? tx.error ?? new Error("专项保存未完成。"));
      };
      const request = store.get(owner);
      const process = (sentenceRow?: Row) => {
        try {
          if (signal.aborted || !active()) throw new Error("专项页面或账号已变化。");
          const raw = localStorage.getItem(key);
          // Even with a valid database row, damaged visible data must be reported.
          if (!replacement) readStateStrict(raw);
          const epoch = localStorage.getItem(grammarRestoreEpochKey) ?? "";
          const row = request.result as Row | undefined;
          let latest: State;
          let currentEpoch = epoch;
          if (replacement) {
            if (replacement.expected !== undefined && (row ? row.raw : raw) !== replacement.expected) throw new Error("专项记录已更新，请重新合并。 ");
            currentEpoch = replacement.epoch;
            latest = readStateStrict(null);
          }
          else if (!row) latest = readStateStrict(raw);
          else {
            currentEpoch = row.epoch;
            latest = epoch === row.epoch ? reconcile(row.raw, raw) : readStateStrict(row.raw);
          }
          rollback = row ? row.raw : raw;
          next = change(latest);
          const nextRaw = JSON.stringify(next); readStateStrict(nextRaw);
          store.put({ raw: replacement ? replacement.raw : nextRaw, epoch: currentEpoch } satisfies Row, owner);
          // A quota failure aborts the database transaction too. Feedback waits
          // for oncomplete, never the individual put request's success event.
          let previousSentence: string | null | undefined, nextSentence: string | null | undefined;
          if (replacement?.sentence) {
            const visible = localStorage.getItem(sentenceMirrorOwnerKey) === owner ? localStorage.getItem(sentenceExpressionKey) : null;
            previousSentence = sentenceRow ? sentenceRow.raw : visible;
            if (replacement.sentence.expected !== undefined && previousSentence !== replacement.sentence.expected) throw new Error("句子记录已更新，请重新合并。");
            nextSentence = replacement.sentence.raw;
            if (replacement.sentence.preserveProfile && previousSentence !== null) nextSentence = JSON.stringify(mergeSentenceStates(emptySentenceState(), readSentenceStateStrict(previousSentence), readSentenceStateStrict(nextSentence)));
            readSentenceStateStrict(nextSentence);
            if (nextSentence && nextSentence.length > 400000) throw new Error("句子记录超过单项备份范围，请先导出核对。");
            store.put({ raw: nextSentence, epoch: currentEpoch } satisfies Row, sentenceRowKey(owner));
          }
          replacement?.prepare(rollback, previousSentence, nextSentence);
          if (!replacement) localStorage.setItem(key, nextRaw);
          mirrored = true;
        } catch (error) { failure = error; tx.abort(); }
      };
      request.onsuccess = () => {
        if (replacement?.sentence) { const extra = store.get(sentenceRowKey(owner)); extra.onsuccess = () => process(extra.result as Row | undefined); }
        else process();
      };
      if (signal.aborted) abort();
    });
  } finally { db.close(); }
}
