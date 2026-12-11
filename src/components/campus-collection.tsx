"use client";
import { useEffect, useState } from "react";
import { noticeTimeProgress } from "../modules/learning/notice-time-course";
import { readSkillRecordsStrict, type SkillRecord } from "../modules/learning/skills";
import StudyIcon from "./study-icons";

export function CampusCard({ record }: { record: SkillRecord }) {
  return (
    <article className="campus-collectible" aria-label="校园行动活动卡">
      <span className="campus-card-number">CAMPUS / 01</span>
      <span className="campus-card-mark" aria-hidden="true">
        <StudyIcon name="course" size={20} />
      </span>
      <h3>时间侦探</h3>
      <p>
        {record.correct
          ? record.assisted
            ? "借助提示，找到了集合时间"
            : "独立听准了一次集合时间"
          : "已参与挑战，下次再试"}
      </p>
      <span className="campus-card-stamp">
        {record.correct ? (record.assisted ? "协助完成" : "独立挑战") : "参与记录"}
      </span>
      <small>这是一张活动记录卡，长期掌握还需复测。</small>
    </article>
  );
}

export default function CampusCollection() {
  const [record, setRecord] = useState<SkillRecord | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const refresh = () => {
      try {
        setRecord(
          noticeTimeProgress(
            readSkillRecordsStrict(localStorage.getItem("english-skills-v1")),
            Date.now(),
          ).check,
        );
        setFailed(false);
      } catch {
        setRecord(null);
        setFailed(true);
      }
    };
    refresh();
    window.addEventListener("storage", refresh);
    window.addEventListener("english-learning-change", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("english-learning-change", refresh);
    };
  }, []);

  return (
    <section className="campus-collection-strip" aria-label="我的活动卡">
      <h2>校园行动纪念卡</h2>
      {failed ? (
        <p role="alert">活动记录暂不可读取，原记录保留。</p>
      ) : record ? (
        <CampusCard record={record} />
      ) : (
        <p className="scope-note">完成一次校园时间挑战，就能留下你的第一张活动卡。</p>
      )}
    </section>
  );
}
