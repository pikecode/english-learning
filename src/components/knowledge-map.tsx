"use client";
import { useState } from "react";
import { lessons, type Lesson } from "../modules/learning/content";
import { curriculumDomains } from "../modules/learning/curriculum";
import type { State } from "../modules/learning/progress";
export default function KnowledgeMap({
  state,
  ready,
  onStart,
}: {
  state: State;
  ready: boolean;
  onStart: (lesson: Lesson) => void;
}) {
  const [search, setSearch] = useState("");
  const filtered = lessons.filter((lesson) =>
    `${lesson.title} ${lesson.goal} ${lesson.category}`
      .toLowerCase()
      .includes(search.trim().toLowerCase()),
  );
  return (
    <section className="map">
      <div className="section-title">
        <div>
          <h2>我的知识地图</h2>
          <p>按小目标补基础，学完再回到语境中运用。</p>
        </div>
        <span>
          {lessons.filter((lesson) => state.progress[lesson.id]).length} /{" "}
          {lessons.length} 已开始
        </span>
      </div>
      <label htmlFor="knowledge-search" className="search-label">
        查找知识点
      </label>
      <input
        id="knowledge-search"
        className="skill-input"
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="例如 时态、代词、比较级"
      />
      {curriculumDomains.map((domain) => {
        const items = filtered.filter((lesson) => lesson.domain === domain);
        if (!items.length) return null;
        const consolidated = items.filter(
          (lesson) => (state.progress[lesson.id]?.level ?? 0) === 3,
        ).length;
        return (
          <details
            className="knowledge-domain"
            key={`${domain}-${Boolean(search)}`}
            open={Boolean(search)}
          >
            <summary>
              {domain}
              <span>
                {items.length} 个目标 · {consolidated} 个通过阶段复测
              </span>
            </summary>
            <div className="cards">
              {items.map((lesson) => {
                const progress = state.progress[lesson.id];
                const prerequisites = lesson.prerequisites
                  ?.map((id) => lessons.find((item) => item.id === id)?.title)
                  .filter(Boolean);
                return (
                  <article key={lesson.id}>
                    <h3>{lesson.title}</h3>
                    <p>{lesson.goal}</p>
                    {Boolean(prerequisites?.length) && (
                      <p className="scope-note">
                        建议先学 {prerequisites?.join("、")}
                      </p>
                    )}
                    <div className="card-bottom">
                      <span className="status">
                        {!progress
                          ? "待学习"
                          : [
                              "需要巩固",
                              "待复习",
                              "逐步巩固",
                              "已通过阶段复测",
                            ][progress.level]}
                      </span>
                      <button
                        className="text-button"
                        disabled={!ready}
                        onClick={() => onStart(lesson)}
                      >
                        {progress ? "巩固练习" : "开始学习"}
                      </button>
                    </div>
                    {progress?.due && (
                      <small>
                        下次复习{" "}
                        {new Date(progress.due).toLocaleDateString("zh-CN")}
                      </small>
                    )}
                  </article>
                );
              })}
            </div>
          </details>
        );
      })}
      {!filtered.length && <p>暂时没有匹配的知识点，可以换一个词查找。</p>}
      <p className="scope-note">
        当前包含 {lessons.length}{" "}
        个原创微课。每节覆盖该主题的基础目标，完整中考覆盖仍在持续核验。
      </p>
    </section>
  );
}
