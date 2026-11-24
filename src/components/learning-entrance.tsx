"use client";
import { useEffect, useState, type ReactNode } from "react";
import LearningAccount, { type AccountStatus } from "./learning-account";
const preferenceKey = "english-entry-experience-v1";
export default function LearningEntrance({ children, accountVisible, busy, onOpenAccount, onServerReady, onIdentityChange, footer }: {
  children: ReactNode; footer: ReactNode; accountVisible: boolean; busy: boolean; onOpenAccount: () => void;
  onServerReady: (ready: boolean) => void; onIdentityChange: (id: string | null) => void;
}) {
  const [status, setStatus] = useState<AccountStatus>({ready:false,failed:false,account:{id:"",name:""},owner:"guest"});
  const [experience,setExperience] = useState(false);
  const [accessOwner,setAccessOwner] = useState<string|null>(null);
  useEffect(()=>{try{setExperience(sessionStorage.getItem(preferenceKey)==="yes");}catch{/* Explicit experience remains available for this page. */}},[]);
  const linked = status.ready && !status.failed && !!status.account.id && status.owner === status.account.id;
  useEffect(()=>{if(linked)setAccessOwner(status.owner);},[linked,status.owner]);
  const mismatch = status.ready && !status.failed && !!status.account.id && status.owner !== status.account.id;
  const allowed = linked || (!mismatch && (accessOwner === status.owner || (experience && (!status.account.id || status.failed))));
  function continueLocally(){try{sessionStorage.setItem(preferenceKey,"yes");}catch{/* No learning records depend on this preference. */}setExperience(true);setAccessOwner(status.owner);}
  return <div className={allowed ? "learning-session" : "learning-entrance"}>
    {!allowed && <section className="account-welcome" aria-label="学习账号入口">
      <a className="brand" href="/">知英语</a><p className="eyebrow">让每一次努力，都有自己的记录</p>
      <h1>登录，留下你的进步。</h1>
      <p>保留学习进度、成长点和写作记录，换设备也能继续。</p>
    </section>}
    {allowed && <aside className="learner-identity" aria-label="当前学习身份">
      <span>{linked ? `当前学生：${status.account.name}` : status.owner !== "guest" ? "本机账号记录 · 身份待确认" : "体验学习 · 本机记录"}</span>
      {!busy && <button className="text-button" onClick={onOpenAccount}>{linked ? "管理学习账号" : "登录账号"}</button>}
    </aside>}
    {allowed && children}
    <div className={!allowed ? "account-entry-panel" : "account-management-panel"} hidden={allowed && !accountVisible}>
      <LearningAccount onServerReady={onServerReady} onIdentityChange={onIdentityChange} onStatusChange={setStatus} prominent={!allowed} paused={busy} />
      {!allowed && status.ready && (!status.account.id || status.failed) && <div className="experience-choice">
        <button className="secondary" onClick={continueLocally}>{status.failed && status.owner!=="guest" ? "继续本机学习" : "先体验一下"}</button>
        <p>{status.failed ? "账号状态尚未确认，继续使用当前本机记录；不会切换身份或删除记录。" : "体验记录保存在此浏览器；共用设备会共用体验进度。正式学习建议每人使用自己的账号。"}</p>
      </div>}
    </div>
    {allowed && footer}
  </div>;
}
