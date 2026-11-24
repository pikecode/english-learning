"use client";
import { useState } from "react";
export default function WritingStarter({ lines, disabled, onAdd }: {
  lines: readonly { en: string; zh: string }[];
  disabled: boolean;
  onAdd: (sentence: string) => void;
}) {
  const [values, setValues] = useState(() => lines.map(line => Array<string>(line.en.split("...").length - 1).fill("")));
  return <div className="writing-starter">
    <h3>先完成一句，再慢慢补充</h3>
    <p>用英文短语填空，预览后加入草稿。加入后仍需检查意思和语法。</p>
    {lines.map((line, index) => {
      const parts = line.en.split("...");
      const complete = values[index].length > 0 && values[index].every(value => /[a-z0-9]/i.test(value) && !/[\u3400-\u9fff]/u.test(value));
      const joined = parts.map((part, position) => part + (values[index][position]?.trim() ?? "")).join("").trim();
      const sentence = /[.!?]$/.test(joined) ? joined : joined + ".";
      return <fieldset key={line.en} disabled={disabled}>
        <legend>第 {index + 1} 句</legend>
        <p>{line.zh}</p>
        <p lang="en">{line.en}</p>
        {values[index].map((value, position) => <div key={position}>
          <label htmlFor={`writing-starter-${index}-${position}`}>第 {index + 1} 句，第 {position + 1} 处英文短语</label>
          <input id={`writing-starter-${index}-${position}`} className="skill-input" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={120} value={value} onChange={event => setValues(previous => previous.map((row, rowIndex) => rowIndex === index ? row.map((item, itemIndex) => itemIndex === position ? event.target.value : item) : row))} />
          {value.trim() && (!/[a-z0-9]/i.test(value) || /[\u3400-\u9fff]/u.test(value)) && <p role="status">请用英文短语、日期或时间填写这一处。</p>}
        </div>)}
        {complete && <p lang="en" aria-label={`第 ${index + 1} 句预览`}>{sentence}</p>}
        <button type="button" disabled={disabled || !complete} onClick={() => { onAdd(sentence); setValues(previous => previous.map((row, rowIndex) => rowIndex === index ? row.map(() => "") : row)); }}>加入第 {index + 1} 句</button>
      </fieldset>;
    })}
  </div>;
}
