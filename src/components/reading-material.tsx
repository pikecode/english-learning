"use client";
import { schoolActivities } from "../modules/learning/skill-content";
import ReadingRouteMap from "./reading-route-map";
import { readingTexts, readingSkillLabels, type ReadingTask } from "../modules/learning/reading";
export default function ReadingMaterial({ task, submitted, disabled = false, onHelp }: { task: ReadingTask; submitted: boolean; disabled?: boolean; onHelp: () => void }) {
  const text = readingTexts.find(item => item.id === task.textId);
  if (!text) return <>
    <p>阅读学校的安排表，找到完成任务需要的信息。</p>
    <div className="schedule">
      <table>
        <caption>School activities</caption>
        <thead>
          <tr>
            <th>Activity</th>
            <th>Time and place</th>
            <th>Before you join</th>
          </tr>
        </thead>
        <tbody>
          {schoolActivities.map((row) => (
            <tr key={row.activity}>
              <th scope="row">{row.activity}</th>
              <td>
                {row.time}
                <br />
                {row.place}
              </td>
              <td>{row.rule}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
    <details
      hidden={disabled}
      className="learning-help"
      onToggle={(event) => {
        if (event.currentTarget.open && !submitted) onHelp();
      }}
    >
      <summary>看不懂，查看词义帮助</summary>
      <p>
        School activities 学校活动；Activity 活动；Time and place
        时间与地点；Before you join 参加前的准备。
      </p>
      {schoolActivities.map((row) => (
        <div className="reading-translation" key={row.activity}>
          <strong lang="en">{row.activity}</strong>
          <p>
            {row.translation.activity} · {row.translation.time} ·{" "}
            {row.translation.place} · {row.translation.rule}
          </p>
        </div>
      ))}
      <p>
        常见词：Monday 星期一；Tuesday 星期二；Thursday 星期四；ball
        球；bicycle 自行车；music 音乐；room 房间；swimming
        游泳；reading 阅读；club 社团。
      </p>
    </details>

  </>;
  return <>
    <p className="eyebrow">{ { story: "故事", report: "观察记录", notice: "通知", poster: "活动海报", map: "路线图与信息表" }[text.genre] } · {readingSkillLabels[task.skill ?? "detail"]}</p>

    <details hidden={disabled} className="learning-help reading-help" onToggle={event => { if (event.currentTarget.open && !submitted) onHelp(); }}>
      <summary>看不懂，查看词义帮助</summary>
      <h3>{text.titleTranslation}</h3>
      <p>问题：{task.translation}</p>
      <ol>{text.sentences.map(sentence => <li key={sentence.en}>{sentence.zh}</li>)}</ol>
      <dl className="writing-support-lines">{text.glossary.map(word => <div key={word.en}><dt lang="en">{word.en}</dt><dd>{word.zh}</dd></div>)}</dl>
      <p>选项的意思：</p><ol type="A">{task.choiceTranslations?.map((translation, index) => <li key={index}>{translation}</li>)}</ol>
      <details className="reading-chunks"><summary>再按短语看懂</summary>{text.sentences.map((sentence, index) => <div key={sentence.en}><p>第 {index + 1} 句</p>{sentence.chunks.map(chunk => <p key={chunk.en}><span lang="en">{chunk.en}</span> · {chunk.zh}</p>)}</div>)}</details>
    </details>
    <article className={`reading-text ${text.genre === "poster" ? "reading-poster" : ""}`} aria-label="阅读正文">
      <h2 lang="en">{text.title}</h2>
      {text.routeMap ? <ReadingRouteMap text={text} /> : <ol>{text.sentences.map(sentence => <li key={sentence.en} lang="en">{sentence.en}</li>)}</ol>}
    </article>
  </>;
}
