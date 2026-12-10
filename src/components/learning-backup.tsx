"use client";
import { readWordBank, wordBankKey } from "../modules/learning/word-bank-meta";
import { useEffect, useState } from "react";
import {
  captureSnapshot,
  parseSnapshot,
  restoreSnapshot,
  type LearningSnapshot,
  type BackupFile,
} from "../modules/storage/backup";
export default function LearningBackup({
  allowServer = true,
}: {
  allowServer?: boolean;
}) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<{
    data: LearningSnapshot;
    label: string;
    revision?: number;
    scope?: string;
  } | null>(null);
  useEffect(() => {
    if (!allowServer)
      setPreview((current) => (current?.scope ? null : current));
  }, [allowServer]);
  async function persistServer(revision: number, scope: string) {
    const response = await fetch("/api/learning-backup", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        revision,
        expectedScope: scope,
        data: captureSnapshot(),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error);
    try {
      localStorage.setItem(
        `english-backup-revision:${scope}`,
        String(result.revision),
      );
    } catch {
      /* The saved server copy remains available if local storage is full. */
    }
    setPreview(null);
    setMessage(
      `已保存到本机服务，版本 ${result.revision}，时间 ${new Date(result.updatedAt).toLocaleString("zh-CN")}`,
    );
  }
  async function saveToServer() {
    setBusy(true);
    setMessage("");
    try {
      const existing = await fetch("/api/learning-backup", {
        cache: "no-store",
      });
      const current = await existing.json();
      if (!existing.ok) throw new Error(current.error);
      const known = Number(
        localStorage.getItem(`english-backup-revision:${current.scope}`) ?? 0,
      );
      if (current.revision > 0 && current.revision !== known) {
        const data = parseSnapshot(current.data);
        if (!data) throw new Error("服务端备份格式无效。");
        setPreview({
          data,
          revision: current.revision,
          scope: current.scope,
          label: `服务端版本 ${current.revision} · ${new Date(current.updatedAt).toLocaleString("zh-CN")}`,
        });
        setMessage("服务端已有这台设备尚未核对的备份，请先选择恢复或替换。");
        return;
      }
      await persistServer(current.revision, current.scope);
    } catch (error) {
      setMessage(
        error instanceof Error
          ? error.message
          : "备份未成功，本地记录仍然保留。",
      );
    } finally {
      setBusy(false);
    }
  }
  async function replacePreview() {
    if (preview?.revision === undefined || !preview.scope) return;
    setBusy(true);
    setMessage("");
    try {
      await persistServer(preview.revision, preview.scope);
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "保存失败，请重新核对备份。",
      );
    } finally {
      setBusy(false);
    }
  }
  async function readServer() {
    setBusy(true);
    setMessage("");
    setPreview(null);
    try {
      const response = await fetch("/api/learning-backup", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      if (!result.data) {
        setMessage("本机服务还没有这个浏览器的备份。");
        return;
      }
      const data = parseSnapshot(result.data);
      if (!data) throw new Error("服务端备份格式无效。");
      setPreview({
        data,
        revision: result.revision,
        scope: result.scope,
        label: `本机备份 · ${new Date(result.updatedAt).toLocaleString("zh-CN")}`,
      });
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "读取失败，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }
  function exportFile() {
    try {
      const backup: BackupFile = {
        version: 1,
        exportedAt: new Date().toISOString(),
        data: captureSnapshot(),
      };
      const url = URL.createObjectURL(
        new Blob([JSON.stringify(backup, null, 2)], {
          type: "application/json",
        }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `english-learning-${new Date().toISOString().slice(0, 10)}.json`;
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setMessage("备份文件已生成。");
    } catch {
      setMessage("无法导出，请检查浏览器存储设置。");
    }
  }
  async function importFile(file: File) {
    setPreview(null);
    setMessage("");
    try {
      if (file.size > 2000000) throw new Error("文件超过 2MB 限制。");
      const input = JSON.parse(await file.text());
      const data = parseSnapshot(input.data);
      if (
        input.version !== 1 ||
        !data ||
        !Number.isFinite(Date.parse(input.exportedAt))
      )
        throw new Error("文件格式无效，请选择应用导出的学习备份。");
      setPreview({
        data,
        label: `导入文件 · ${new Date(input.exportedAt).toLocaleString("zh-CN")}`,
      });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "文件读取失败。");
    }
  }
  return (
    <details id="learning-backup" tabIndex={-1} className="goal-panel">
      <summary>学习数据与备份</summary>
      <p>
        导出文件可迁移到另一台设备。登录后备份关联学习账号，匿名时按浏览器会话保存。
      </p>
      <div className="backup-actions">
        <button disabled={busy} onClick={exportFile}>
          导出学习记录
        </button>
        <label className="file-picker">
          导入备份文件
          <input
            type="file"
            accept="application/json,.json"
            disabled={busy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void importFile(file);
              e.target.value = "";
            }}
          />
        </label>
        <button
          className="secondary"
          disabled={busy || !allowServer}
          onClick={() => void saveToServer()}
        >
          保存到本机服务
        </button>
        <button
          className="secondary"
          disabled={busy || !allowServer}
          onClick={() => void readServer()}
        >
          检查本机备份
        </button>
      </div>
      {preview && (
        <div className="lesson">
          <h3>恢复预览</h3>
          <p>{preview.label}</p>
          <p>
            包含 {Object.keys(preview.data).length}{" "}
            类学习记录。恢复后将以这份记录替换当前学习进度。
          </p>
          {preview.data[wordBankKey] && <p>其中包含 {Object.keys(readWordBank(preview.data[wordBankKey]!)?.entries ?? {}).length} 个词卡进度；近期检查与学习日期会一起恢复。</p>}
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await restoreSnapshot(preview.data);
                if (preview.scope && preview.revision !== undefined)
                  localStorage.setItem(
                    `english-backup-revision:${preview.scope}`,
                    String(preview.revision),
                  );
                location.reload();
              } catch {
                setMessage("恢复失败，已尝试还原原有记录，请检查存储空间。");
              } finally { setBusy(false); }
            }}
          >
            确认恢复并刷新
          </button>
          {preview.revision !== undefined && (
            <button
              className="secondary"
              disabled={busy || !allowServer}
              onClick={() => void replacePreview()}
            >
              已核对，使用本机记录替换
            </button>
          )}
          <button className="secondary" onClick={() => setPreview(null)}>
            取消
          </button>
        </div>
      )}
      {busy && <p role="status">正在连接备份服务…</p>}
      {message && <p role="status">{message}</p>}
    </details>
  );
}
