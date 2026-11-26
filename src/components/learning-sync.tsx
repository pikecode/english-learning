"use client";
import { useEffect, useRef, useState } from "react";
import {
  learningKeys,
  captureSnapshot,
  parseSnapshot,
  restoreSnapshot,
  type LearningSnapshot,
} from "../modules/storage/backup";
import { localOwner } from "../modules/storage/identity";
import { learningChangeEvent } from "../modules/storage/learning-store";
import {
  mergeSnapshots,
  sameSnapshot,
  serverSyncSnapshot,
  SyncConflict,
} from "../modules/storage/sync-merge";

export default function LearningSync({
  userId,
  busy,
  onApplied,
  onReview,
}: {
  userId: string | null;
  busy: boolean;
  onApplied: () => void;
  onReview: () => void;
}) {
  const current = useRef({ busy, onApplied });
  current.current = { busy, onApplied };
  const [message, setMessage] = useState("本机已保存，正在同步…");
  const [needsReview, setNeedsReview] = useState(false);
  useEffect(() => {
    setNeedsReview(false);
    if (!userId) return;
    let stopped = false,
      running = false,
      timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    let retry = 5000;
    let changeDuringRun = false;
    let externalChange = false;
    const key = `english-sync-base:${userId}`;
    let base: LearningSnapshot = {};
    try {
      base =
        parseSnapshot(JSON.parse(localStorage.getItem(key) ?? "null")) ?? {};
    } catch {
      /* First synchronization uses an empty baseline. */
    }
    function schedule(delay = 1000) {
      if (stopped) return;
      clearTimeout(timer);
      timer = setTimeout(() => void sync(), delay);
    }
    async function sync() {
      if (stopped || running) return;
      if (localOwner() !== userId) return;
      if (!navigator.onLine) {
        setMessage("本机已保存，联网后自动同步");
        schedule(retry);
        return;
      }
      running = true;
      controller = new AbortController();
      const timeout = setTimeout(() => controller?.abort(), 10000);
      try {
        for (let attempt = 0; attempt < 3; attempt++) {
          const response = await fetch("/api/learning-backup", {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("network");
          const remote = await response.json();
          if (stopped || localOwner() !== userId) return;
          if (remote.accountId !== userId) {
            setMessage("账号状态已变化，请刷新页面后继续同步");
            return;
          }
          const data = remote.data === null ? {} : parseSnapshot(remote.data);
          if (!data) throw new SyncConflict("服务端格式");
          const local = captureSnapshot();
          const merged = mergeSnapshots(base, local, data);
          const outgoing = serverSyncSnapshot(merged, data);
          if (!sameSnapshot(outgoing, data)) {
            const saved = await fetch("/api/learning-backup", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                data: outgoing,
                revision: remote.revision,
                expectedScope: remote.scope,
              }),
              signal: controller.signal,
            });
            if (saved.status === 409) continue;
            if (!saved.ok) throw new Error("network");
          }
          if (stopped || localOwner() !== userId) return;
          if (!sameSnapshot(local, captureSnapshot())) {
            schedule(300);
            return;
          }
          if (externalChange || !sameSnapshot(merged, local)) {
            if (current.current.busy) {
              setMessage("本机已保存，其他设备的更新将在本次学习结束后合并");
              schedule(3000);
              return;
            }
            await restoreSnapshot(merged, undefined, local["english-learning-v1"] ?? null, local["english-sentences-v1"] ?? null);
            externalChange = false;
            current.current.onApplied();
          }
          base = merged;
          localStorage.setItem(key, JSON.stringify(base));
          retry = 5000;
          setMessage("学习进度已自动同步");
          setNeedsReview(false);
          schedule(30000);
          return;
        }
        throw new Error("retry");
      } catch (error) {
        if (stopped) return;
        if (error instanceof SyncConflict) {
          setNeedsReview(true);
          setMessage(error.path === "专项记录时间顺序"
            ? "两台设备的专项作答时间顺序不一致，本次未自动合并。请核对备份，两端原始记录仍保留。"
            : "部分进度需要核对，请到“我的进步”中的备份查看记录");
          return;
        }
        setMessage("本机已保存，稍后自动重试同步");
        schedule(retry);
        retry = Math.min(retry * 2, 60000);
      } finally {
        clearTimeout(timeout);
        running = false;
        if (changeDuringRun && !stopped) { changeDuringRun = false; schedule(100); }
      }
    }
    const wake = (delay = 1000) => {
      if (running) { changeDuringRun = true; return; }
      schedule(delay);
    };
    const changed = () => {
      setMessage("本机已保存，正在同步…");
      wake();
    };
    const storageChanged = (event: StorageEvent) => {
      if (event.key && learningKeys.some((key) => key === event.key)) {
        externalChange = true;
        wake();
      }
    };
    const visible = () => {
      if (!document.hidden) wake(100);
    };
    window.addEventListener(learningChangeEvent, changed);
    window.addEventListener("storage", storageChanged);
    window.addEventListener("online", changed);
    document.addEventListener("visibilitychange", visible);
    schedule(100);
    return () => {
      stopped = true;
      clearTimeout(timer);
      controller?.abort();
      window.removeEventListener(learningChangeEvent, changed);
      window.removeEventListener("storage", storageChanged);
      window.removeEventListener("online", changed);
      document.removeEventListener("visibilitychange", visible);
    };
  }, [userId]);
  return userId ? (
    <div className={`sync-status${!needsReview && (message === "学习进度已自动同步" || message === "本机已保存，正在同步…") ? " quiet-status" : ""}`}>
      <p role="status">{message}</p>
      {needsReview && <button type="button" className="secondary" disabled={busy} onClick={onReview}>{busy ? "结束本次练习后核对备份" : "查看学习备份"}</button>}
    </div>
  ) : null;
}
