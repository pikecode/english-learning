"use client";
import { CampusCard } from "./campus-collection";
import GrowthProgress from "./growth-progress";
import NoticeMissionScene from "./notice-mission-scene";
import { useEffect, useRef, useState } from "react";
import { noticeTimeCourse, noticeTimeMaterial, noticeTimeProgress } from "../modules/learning/notice-time-course";
import { matchesEnglishAnswer } from "../modules/learning/answers";
import { appendSkillRecord, readSkillRecordsStrict, type SkillRecord } from "../modules/learning/skills";
import { newLearningId } from "../modules/learning/id";
import { localOwner } from "../modules/storage/identity";
import { writeLearningItem } from "../modules/storage/learning-store";
import { claimLearningAudio, listenForOtherAudio } from "../modules/learning/audio-control";
import { readAudioSpeed } from "../modules/client/audio-player";
import { runWithOwnerLock } from "../modules/client/locked-storage";
import AudioSpeedToggle from "./audio-speed-toggle";
const key="english-skills-v1",epochKey="english-grammar-restore-epoch-v1";
type Phase="guided"|"check"|"result";
export default function NoticeTimeCourse({direct=false,review=false,onClose}:{direct?:boolean;review?:boolean;onClose:()=>void}) {
  const [phase,setPhase]=useState<Phase>(direct?"check":"guided"),[ready,setReady]=useState(false),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [records,setRecords]=useState<SkillRecord[]>([]),[answer,setAnswer]=useState(""),[help,setHelp]=useState(false),[assisted,setAssisted]=useState(false),[heard,setHeard]=useState(false),[playing,setPlaying]=useState(false),[saving,setSaving]=useState(false),[saved,setSaved]=useState<SkillRecord|null>(null);
  const [resumed,setResumed]=useState(false);
  const [calendarFixed,setCalendarFixed]=useState(false);
  const [roundGuided,setRoundGuided]=useState<SkillRecord|null>(null),[roundCheck,setRoundCheck]=useState<SkillRecord|null>(null);
  const owner=useRef("guest"),epoch=useRef<string|null>(null),alive=useRef(false),busy=useRef(false),generation=useRef(0),pending=useRef<SkillRecord|null>(null),abort=useRef<AbortController|null>(null),player=useRef<HTMLAudioElement|null>(null),timer=useRef<ReturnType<typeof setTimeout>|null>(null),token=useRef(0);
  const stage=phase==="check"?"check":"guided",material=noticeTimeMaterial(stage),progress=noticeTimeProgress(records,Date.now());
  const missionTime=material.question.answers.find(value=>/^\d{1,2}:\d{2}$/.test(value))!;
  function stop(){token.current++;player.current?.pause();if(timer.current)clearTimeout(timer.current);if(alive.current)setPlaying(false);}
  useEffect(()=>{
    alive.current=true;
    try{owner.current=localOwner();epoch.current=localStorage.getItem(epochKey);const current=readSkillRecordsStrict(localStorage.getItem(key));setRecords(current);const previous=noticeTimeProgress(current,Date.now());if(review&&!previous.due){setError("这轮复测尚未到期，或已在另一页完成。请返回首页查看最新安排。");}if(!direct&&previous.resume&&previous.guided){setPhase("check");setRoundGuided(previous.guided);setResumed(true);}}catch{setError("学习记录暂时无法读取，原文未修改。请返回进度页导出核对。");}setReady(true);
    const changed=()=>{try{if(localOwner()!==owner.current||localStorage.getItem(epochKey)!==epoch.current){generation.current++;abort.current?.abort();stop();setError("学习身份或恢复版本已变化，请返回首页后重新进入；当前输入未覆盖。");return;}if(!busy.current){const current=readSkillRecordsStrict(localStorage.getItem(key));setRecords(current);}}catch{stop();setError("学习记录暂时无法读取，请保留当前输入，返回进度页核对。");}};
    window.addEventListener("storage",changed);window.addEventListener("english-learning-change",changed);const unlisten=listenForOtherAudio("skills",stop);
    const hide=()=>{if(document.hidden)stop();};document.addEventListener("visibilitychange",hide);
    return()=>{alive.current=false;generation.current++;abort.current?.abort();stop();window.removeEventListener("storage",changed);window.removeEventListener("english-learning-change",changed);document.removeEventListener("visibilitychange",hide);unlisten();};
  },[direct,review]);
  function move(next:Phase){if(busy.current)return;stop();generation.current++;setPhase(next);setCalendarFixed(false);setAnswer("");setHelp(false);setAssisted(false);setHeard(false);setSaved(null);pending.current=null;setNotice("");window.scrollTo({top:0});}
  async function play(){
    if(!player.current||playing||saving||error)return;stop();const current=++token.current;setHeard(false);setPlaying(true);setNotice("");claimLearningAudio("skills");player.current.currentTime=0;player.current.playbackRate=readAudioSpeed();
    timer.current=setTimeout(()=>{if(current===token.current){stop();setNotice("播放未完成，可以重试，或查看文字稿辅助学习。");}},60000);
    try{await player.current.play();}catch{if(current===token.current){stop();setNotice("浏览器未能播放音频，可以重试，或查看文字稿辅助学习。");}}
  }
  function showHelp(){if(busy.current||saved)return;setHelp(true);setAssisted(true);pending.current=null;}
  const listeningRequired=phase==="check"&&!heard&&!help;
  function chooseGuided(value:string){if(busy.current||saved)return;pending.current=null;setAnswer(value);void submit(value);}
  async function submit(selected=answer){
    if(busy.current||!ready||error||saved||!selected.trim()||phase==="result"||listeningRequired)return;
    busy.current=true;setSaving(true);setNotice("");const run=generation.current,controller=new AbortController();abort.current=controller;
    const helped=stage==="guided"||assisted||help;
    pending.current??={id:newLearningId(),roundId:`${noticeTimeCourse.id}:${stage}:${newLearningId()}`,kind:"listening",taskId:material.question.id,at:new Date().toISOString(),correct:matchesEnglishAnswer(selected,material.question.answers),assisted:helped,text:selected.trim()};const event=pending.current;
    const active=()=>alive.current&&!controller.signal.aborted&&run===generation.current&&localOwner()===owner.current&&localStorage.getItem(epochKey)===epoch.current;
    try{
      const write=()=>{if(!active())throw Error();const next=appendSkillRecord(localStorage.getItem(key),event);writeLearningItem(key,JSON.stringify(next));return next;};
      const next=await runWithOwnerLock(`english-skills:${owner.current}`,write,{controller});
      if(!active())throw Error();setRecords(next);setSaved(event);if(stage==="guided")setRoundGuided(event);else setRoundCheck(event);stop();
    }catch{if(alive.current&&run===generation.current)setNotice("本次回答尚未保存，请重试；当前答案仍在本页。");}
    finally{busy.current=false;if(alive.current)setSaving(false);}
  }
  const top=<button className="text-button" disabled={saving} onClick={()=>{if(!busy.current){stop();onClose();}}}>返回今日学习</button>;
  if(!ready)return <section className="workspace ability-course">{top}<p role="status">正在准备你的能力课…</p></section>;
  if(error)return <section className="workspace ability-course">{top}<h1>{noticeTimeCourse.title}</h1><p role="alert">{error}</p>{answer&&<p>未保存的回答：{answer}</p>}</section>;
  return <section className="workspace ability-course campus-adventure" aria-label="通知时间能力课">
    {top}<p className="course-kicker sr-only">{review&&phase!=="result"?"到期复测 · 同一段通知":phase==="guided"?"1 / 2 一起试":phase==="check"?"2 / 2 自己试":"本轮回顾"}</p>
    {phase!=="result" && <p className="lesson-position">{phase==="guided"?"一起试 · 1 / 2":"自己试 · 2 / 2"}</p>}
    <h1>{phase==="result"?"这一轮的收获":phase==="guided"?"活动最终几点开始？":"最终几点集合？"}</h1>
    {phase==="guided"||phase==="check"?<>
      {saved && <NoticeMissionScene park={phase==="check"} time={saved?.correct||calendarFixed?missionTime:undefined} resolved={!!saved?.correct||calendarFixed} />}
      {!saved && <div className="campus-message"><span className="campus-avatar" aria-hidden="true">林</span><p><strong>小林{review?" · 同段复测":""}</strong>{phase==="guided"?"我记得是四点，通知好像改了。帮我听一下？":review?"这段通知我们听过，再试试还记不记得集合时间。":"周末一起做志愿者吧！先确认一下集合时间。"}</p></div>}
      {resumed && phase === "check" && <p className="course-resume">接着上次，换段试试。</p>}
      <div className="audio-control-row"><button className={`course-listen-button${playing?" is-playing":""}`} onClick={()=>void play()} disabled={playing||saving}><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m4 9 5-4v14l-5-4H1V9Zm9-1a6 6 0 0 1 0 8m4-12a11 11 0 0 1 0 16" /></svg>{playing?"正在播放通知…":heard?"再听一遍通知":"播放通知"}</button><AudioSpeedToggle disabled={playing||saving} /></div>

      {!saved&&<button className="text-button" disabled={saving||help} onClick={showHelp}>{help?"本轮已使用文字帮助":"听不清，查看文字稿"}</button>}
      {help&&!saved&&<div className="course-help"><p className="course-lead">{review?"这是上次练过的志愿者通知。这次只检验隔一段时间后还能否听准；同段复测不等于新材料检验。":phase==="guided"?"先看看意思，再找出最终时间。一起练会按辅助记录。":"换一段志愿者通知。只记最终集合时间，注意否定的时间可能在前面，也可能在后面。"}</p><p lang="en">{material.notice.sentence}</p><p>{material.notice.translation}</p><small>本轮会记录为借助帮助，之后可以再独立练。</small></div>}
      {phase === "guided" ? !saved && <div className="guided-choice"><p className="scope-note">点选即检查</p><div role="group" aria-label="选择最终开始时间">{["4:00","4:30"].map(value=><button key={value} className={`secondary${answer===value?" guided-selected":""}`} disabled={saving||!!saved} aria-pressed={answer===value} onClick={()=>chooseGuided(value)}>{value}</button>)}</div>{!saved&&answer&&!saving&&notice&&<button className="course-primary" onClick={()=>void submit()}>重试保存这次回答</button>}</div> : !saved && <form onSubmit={e=>{e.preventDefault();void submit();}}><label className="sr-only" htmlFor="course-time-answer">最终几点集合？</label><input id="course-time-answer" placeholder="输入时间，如 8:15；回车检查" enterKeyHint="done" className="skill-input" maxLength={100} autoComplete="off" autoCapitalize="off" spellCheck={false} disabled={saving||!!saved} value={answer} onChange={e=>{if(!busy.current){setAnswer(e.target.value);pending.current=null;}}}/>{!saved&&<p id="course-submit-reason" className="scope-note" role="status">{heard?"本轮已完整播放，可以填写时间。":!answer.trim()?"请先填写最终时间。":listeningRequired?playing?"通知正在播放，听完后即可检查。":"答案已填写。请先完整播放通知，或查看文字稿后按辅助练习提交。":help?"可以检查了；本轮会按文字帮助记录。":"可以检查答案了。"}</p>}<button className="course-primary" aria-describedby="course-submit-reason" disabled={saving||!!saved||!answer.trim()||listeningRequired}>{saving?"正在保存…":"检查并保存时间"}</button></form>}
      {saved&&<div className="course-feedback" role="status"><h2>{saved.correct?"最终时间找对了":"先看清被否定的是哪个时间"}</h2><GrowthProgress key={saved.id} receipt compact /><p>{saved.correct?(phase==="guided"?"小林的日历更新了，美术活动不会记错时间了。":"集合时间确认了，小林可以按新通知做准备。"):"先别急着出发，再听一次，找出新的时间。"}</p>{saved.correct&&<details className="campus-reply"><summary>用英语回复小林</summary><p lang="en">See you at {missionTime}!</p><small>到时见！试着读一句，不额外计分。</small></details>}{!saved.correct&&<div className="mission-correction"><button className="secondary" disabled={calendarFixed} onClick={()=>setCalendarFixed(true)}>{calendarFixed?"已按提示核对":`把日历改为${missionTime}`}</button></div>}<details><summary>查看原句与记录</summary><p>{material.question.explanation}</p><p lang="en">{material.question.evidence}</p><small>{saved.assisted?"本轮借助示范或文字帮助完成。":"本轮未查看文字稿。"}</small></details><button onClick={()=>move(phase==="guided"?"check":"result")}>{phase==="guided"?"换一段，自己试一试":"看看本轮进步"}</button></div>}
    </>:<>
      {roundCheck && <CampusCard record={roundCheck} />}
      <div className="course-feedback campus-result"><h2>{roundCheck?.correct&&!roundCheck.assisted?review?"隔了一段时间，这次仍听对了":"这一次，你没看稿也听对了":"找到了下一次要练的地方"}</h2><details><summary>查看本轮记录</summary><ul>{!review&&<li>{resumed ? "上次的引导练习" : "示范后的练习"}：{roundGuided?roundGuided.correct?"借助示范找对时间":"还需巩固否定信息":"本轮跳过；未记录为完成"}。</li>}<li>{review ? "同段复测" : "换段检查"}：{roundCheck?.correct?roundCheck.assisted?"借助文字找对时间":"本轮未看稿答对时间":"最终时间仍需巩固"}。</li></ul><small>本次只检查时间信息。</small></details></div>
      {roundCheck && <GrowthProgress key={`result-${roundCheck.id}`} receipt compact />}
      <p className="campus-return-note">活动卡已收进“我的收藏”。下次复测：{progress.nextReviewAt ? new Date(progress.nextReviewAt).toLocaleString("zh-CN",{timeZone:"Asia/Shanghai",month:"numeric",day:"numeric",hour:"2-digit",minute:"2-digit",hour12:false}) : "请查看学习计划"}（上海时间）</p><button className="course-primary" onClick={onClose}>完成本轮，回到今日学习</button>
    </>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    <audio key={material.audio} ref={player} src={material.audio} preload="none" onEnded={event=>{if(alive.current&&event.currentTarget===player.current&&!document.hidden){if(timer.current)clearTimeout(timer.current);setPlaying(false);setHeard(true);}}} onError={()=>{stop();setNotice("音频暂时无法读取，可重试或查看文字稿辅助学习。");}}/>
  </section>;
}
