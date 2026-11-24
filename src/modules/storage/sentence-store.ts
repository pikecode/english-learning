import { readSentenceStateStrict, sentenceExpressionKey, sentenceMirrorOwnerKey, sentenceRowKey, type SentenceState } from "../learning/sentence-expression-evidence";
import { grammarRestoreEpochKey, openLearningDatabase } from "./grammar-store";
import { learningChangeEvent } from "./learning-store";
interface Row { raw: string | null; epoch: string }

export async function sentenceTransaction(owner: string, change: ((state: SentenceState) => SentenceState) | null, active: () => boolean, signal: AbortSignal): Promise<SentenceState> {
  const db = await openLearningDatabase(signal);
  try {
    return await new Promise<SentenceState>((resolve, reject) => {
      const tx = db.transaction("owners", "readwrite"), store = tx.objectStore("owners");
      let next: SentenceState, failure: unknown, mirrored = false, rollback: string | null = null, rollbackOwner: string | null = null;
      const abort = () => { failure = signal.reason ?? new Error("句子保存已取消。"); try { tx.abort(); } catch {} };
      signal.addEventListener("abort", abort, { once: true });
      tx.oncomplete = () => { signal.removeEventListener("abort", abort); if (change) globalThis.window?.dispatchEvent(new Event(learningChangeEvent)); resolve(next); };
      tx.onabort = () => {
        signal.removeEventListener("abort", abort);
        if (mirrored && active()) try {
          localStorage.removeItem(sentenceMirrorOwnerKey);
          if (rollback === null) localStorage.removeItem(sentenceExpressionKey); else localStorage.setItem(sentenceExpressionKey, rollback);
          if (rollbackOwner !== null) localStorage.setItem(sentenceMirrorOwnerKey, rollbackOwner);
          globalThis.window?.dispatchEvent(new Event(learningChangeEvent));
        } catch { /* Committed transaction data is retained for recovery. */ }
        reject(failure ?? tx.error ?? new Error("句子保存未完成。"));
      };
      const request = store.get(sentenceRowKey(owner));
      request.onsuccess = () => {
        try {
          if (signal.aborted || !active()) throw new Error("句子页面或账号已变化。");
          const previousOwner = localStorage.getItem(sentenceMirrorOwnerKey);
          const previousRaw = localStorage.getItem(sentenceExpressionKey);
          const belongs = previousOwner === owner;
          const raw = belongs ? previousRaw : null;
          const local = readSentenceStateStrict(raw), row = request.result as Row | undefined;
          const epoch = localStorage.getItem(grammarRestoreEpochKey) ?? "";
          let latest = local, currentEpoch = epoch;
          if (row) {
            const canonical = readSentenceStateStrict(row.raw); currentEpoch = row.epoch;
            latest = canonical;
          }
          rollback = belongs && row ? row.raw : previousRaw;
          rollbackOwner = belongs && row ? owner : previousOwner;
          next = change ? change(latest) : latest;
          const serialized = JSON.stringify(next); readSentenceStateStrict(serialized);
          if (serialized.length > 400000) throw new Error("句子记录超过单项备份范围，请先导出核对。");
          if (!change && row?.raw === null && raw === null) return;
          if (change || row || raw !== null) {
            store.put({ raw: serialized, epoch: currentEpoch } satisfies Row, sentenceRowKey(owner));
            if (previousOwner !== owner || previousRaw !== serialized) {
              mirrored = true;
              localStorage.removeItem(sentenceMirrorOwnerKey);
              localStorage.setItem(sentenceExpressionKey, serialized);
              localStorage.setItem(sentenceMirrorOwnerKey, owner);
            }
          }
        } catch (error) { failure = error; tx.abort(); }
      };
      if (signal.aborted) abort();
    });
  } finally { db.close(); }
}
