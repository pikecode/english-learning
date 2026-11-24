"use client";
import { useEffect, useRef, useState } from "react";
import { localOwner, switchLocalOwner } from "../modules/storage/identity";
import { parseSnapshot } from "../modules/storage/backup";
export interface AccountStatus { ready: boolean; failed: boolean; account: { id: string; name: string }; owner: string; }
interface Account {
  id: string;
  name: string;
  username?: string;
}
export default function LearningAccount({
  onServerReady,
  onIdentityChange,
  onStatusChange,
  prominent = false,
  paused = false,
}: {
  onServerReady: (ready: boolean) => void;
  onIdentityChange: (id: string | null) => void;
  onStatusChange?: (status: AccountStatus) => void;
  prominent?: boolean;
  paused?: boolean;
}) {
  const [account, setAccount] = useState<Account | null>(null);
  const [owner, setOwner] = useState("guest");
  const [mode, setMode] = useState<"login" | "register">("login");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState("");
  const [sessionFailed, setSessionFailed] = useState(false);
  const [sessionLoading, setSessionLoading] = useState(false);
  const [retryAt, setRetryAt] = useState(0);
  const [clock, setClock] = useState(0);
  const mounted = useRef(false);
  const generation = useRef(0);
  const sessionRequest = useRef<AbortController | null>(null);
  const resumeSession = useRef(false);
  useEffect(() => {
    onStatusChange?.({ ready: ready && !sessionLoading, failed: sessionFailed, account: { id: account?.id ?? "", name: account?.username ?? account?.name ?? "" }, owner });
  }, [ready, sessionLoading, sessionFailed, account, owner, onStatusChange]);
  const retrySeconds = Math.max(0, Math.ceil((retryAt - clock) / 1000));
  useEffect(() => {
    mounted.current = true;
    void loadAccount();
    return () => {
      mounted.current = false;
      generation.current++;
      sessionRequest.current?.abort();
    };
  }, []);
  useEffect(() => {
    if (paused && sessionRequest.current) {
      generation.current++;
      sessionRequest.current.abort();
      sessionRequest.current = null;
      resumeSession.current = true;
      setSessionLoading(false);
    } else if (!paused && resumeSession.current) {
      resumeSession.current = false;
      void loadAccount();
    }
  }, [paused]);
  useEffect(() => {
    if (!retryAt) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setClock(now);
      if (now >= retryAt) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [retryAt]);
  async function loadAccount() {
    if (!mounted.current) return;
    const request = ++generation.current;
    sessionRequest.current?.abort();
    const controller = new AbortController();
    sessionRequest.current = controller;
    const current = () => mounted.current && request === generation.current;
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 10000);
    let waitSeconds = 0;
    let failureMessage = "暂时无法确认账号状态，本机记录保留，可以继续本地学习。";
    setSessionLoading(true);
    setMessage("");
    onIdentityChange(null);
    onServerReady(false);
    try {
      setOwner(localOwner());
      const response = await fetch("/api/auth/get-session", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!current()) return;
      if (response.status === 429) {
        const value = Number(response.headers.get("Retry-After") ?? response.headers.get("X-Retry-After"));
        waitSeconds = Number.isFinite(value) && value > 0 ? Math.min(60, Math.ceil(value)) : 15;
        failureMessage = "账号状态读取较频繁，请稍等后重试。本机记录保留。";
        throw new Error(failureMessage);
      }
      if (!response.ok)
        throw new Error("暂时无法确认账号状态，本机记录保留，可以继续本地学习。");
      const session = await response.json();
      if (!current()) return;
      if (session !== null && (
        typeof session !== "object" || !session.user ||
        typeof session.user.id !== "string" || !session.user.id ||
        typeof session.user.name !== "string"
      )) {
        failureMessage = "账号状态格式异常，本机记录保留，请重新读取。";
        throw new Error(failureMessage);
      }
      const user = session?.user ?? null;
      const currentOwner = localOwner();
      if (!user && currentOwner !== "guest") {
        await switchLocalOwner("guest");
        location.reload();
        return;
      }
      setAccount(user);
      setSessionFailed(false);
      setRetryAt(0);
      setMessage("");
      onIdentityChange(currentOwner === user?.id ? user.id : null);
      setOwner(currentOwner);
      onServerReady(!user || currentOwner === user.id);
    } catch (error) {
      if (!current()) return;
      onIdentityChange(null);
      onServerReady(false);
      setSessionFailed(true);
      const now = Date.now();
      setClock(now);
      setRetryAt(waitSeconds ? now + waitSeconds * 1000 : 0);
      setMessage(timedOut ? "读取账号状态超时，本机记录保留，请重试。" : failureMessage);
    } finally {
      clearTimeout(timeout);
      if (current()) {
        sessionRequest.current = null;
        setReady(true);
        setSessionLoading(false);
      }
    }
  }
  async function authenticate(event: React.FormEvent) {
    event.preventDefault();
    onIdentityChange(null);
    onServerReady(false);
    setBusy(true);
    setMessage("");
    try {
      const normalized = username.trim().toLowerCase();
      const body =
        mode === "register"
          ? {
              username: normalized,
              name: username.trim(),
              password,
              email: `${normalized}@learn.invalid`,
            }
          : { username: normalized, password };
      const response = await fetch(
        mode === "register"
          ? "/api/auth/sign-up/email"
          : "/api/auth/sign-in/username",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      if (!response.ok) {
        const result = await response.json();
        throw new Error(
          result.code === "USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL" ||
            result.code === "USERNAME_IS_ALREADY_TAKEN"
            ? "这个学习账号已存在，请登录或换一个账号名。"
            : "账号或密码未通过检查，请核对后重试。",
        );
      }
      setPassword("");
      await loadAccount();
    } catch (error) {
      await loadAccount();
      setMessage(
        error instanceof Error ? error.message : "操作失败，请稍后重试。",
      );
    } finally {
      setBusy(false);
    }
  }
  async function useLocalRecords() {
    if (!account || busy) return;
    setBusy(true);
    try {
      await switchLocalOwner(account.id, undefined, owner === "guest");
      location.reload();
    } catch {
      setMessage("本机记录切换失败，请先导出记录后再重试。");
    } finally { setBusy(false); }
  }
  async function useAccountBackup() {
    if (!account) return;
    setBusy(true);
    setMessage("");
    try {
      const response = await fetch("/api/learning-backup", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      const data = parseSnapshot(result.data);
      if (!data) {
        setMessage("这个账号还没有服务端备份，可以先使用本机记录。");
        return;
      }
      await switchLocalOwner(account.id, data);
      try {
        localStorage.setItem(
          `english-backup-revision:${result.scope}`,
          String(result.revision),
        );
      } catch {
        /* Restored learning records remain usable without this cache. */
      }
      location.reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "账号备份读取失败。");
    } finally {
      setBusy(false);
    }
  }
  async function signOut() {
    onIdentityChange(null);
    onServerReady(false);
    setBusy(true);
    setMessage("");
    const previousOwner = localOwner();
    let localSwitched = false;
    try {
      await switchLocalOwner("guest");
      localSwitched = true;
      const response = await fetch("/api/auth/sign-out", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      if (!response.ok) throw new Error("退出未成功，请重试。");
      try { sessionStorage.removeItem("english-entry-experience-v1"); } catch { /* Exit still succeeds without a device preference. */ }
      location.reload();
    } catch (error) {
      if (localSwitched) {
        try {
          await switchLocalOwner(previousOwner);
        } catch {
          setMessage("本机记录切换失败，原账号缓存仍保留，请刷新重试。");
          setBusy(false);
          return;
        }
      }
      await loadAccount();
      setMessage(error instanceof Error ? error.message : "退出未成功。");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="goal-panel account-panel" id="learning-account">
      <h2>我的学习账号</h2>
      {!ready || sessionLoading ? (
        <p>正在读取账号状态…</p>
      ) : sessionFailed ? (
        <>
          <p>账号状态暂时未确认，本地学习仍可继续。</p>
          <button type="button" className="secondary" disabled={busy || retrySeconds > 0} onClick={() => void loadAccount()}>
            {retrySeconds > 0 ? `${retrySeconds}秒后可重试` : "重新读取账号状态"}
          </button>
        </>
      ) : account ? (
        <>
          <p>
            当前登录 <strong>{account.username ?? account.name}</strong>
          </p>
          {owner !== account.id ? (
            <div className="lesson">
              <h3>选择这台设备的学习记录</h3>
              <p>选择后刷新页面，原身份的本机记录会单独保留。</p>
              <button disabled={busy} onClick={useLocalRecords}>
                {owner === "guest"
                  ? "把本机进度关联到这个账号"
                  : "恢复这个账号的本机记录"}
              </button>
              <button
                className="secondary"
                disabled={busy}
                onClick={() => void useAccountBackup()}
              >
                载入这个账号的服务端备份
              </button>
            </div>
          ) : (
            <p>本机记录已关联，学习进度会自动同步，也可以使用下方备份。</p>
          )}
          <button
            className="text-button"
            disabled={busy}
            onClick={() => void signOut()}
          >
            退出账号，回到匿名学习
          </button>
        </>
      ) : (
        <>
          <p>使用学习账号保存服务端备份，另一台设备登录后可以恢复。</p>
          <details open={prominent || undefined}>
            <summary>登录或创建学习账号</summary>
            <div className="account-mode">
              <button
                className={mode === "login" ? "" : "secondary"}
                onClick={() => setMode("login")}
              >
                登录
              </button>
              <button
                className={mode === "register" ? "" : "secondary"}
                onClick={() => setMode("register")}
              >
                创建账号
              </button>
            </div>
            <form onSubmit={(event) => void authenticate(event)}>
              <label htmlFor="learning-username">学习账号</label>
              <input
                id="learning-username"
                className="skill-input"
                value={username}
                onChange={(event) => setUsername(event.target.value)}
                autoComplete="username"
                pattern="[A-Za-z0-9_]{3,24}"
                required
                minLength={3}
                maxLength={24}
                disabled={busy}
              />
              <small>3～24 位字母、数字或下划线</small>
              <label htmlFor="learning-password">密码</label>
              <input
                id="learning-password"
                className="skill-input"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete={
                  mode === "register" ? "new-password" : "current-password"
                }
                minLength={10}
                maxLength={128}
                required
                disabled={busy}
              />
              <small>至少 10 个字符，请自行保存</small>
              <button className="guided-primary" disabled={busy}>
                {busy
                  ? "正在处理…"
                  : mode === "register"
                    ? "创建学习账号"
                    : "登录学习账号"}
              </button>
            </form>
          </details>
        </>
      )}
      {message && (
        <p className="notice" role="status">
          {message}
        </p>
      )}
    </section>
  );
}
