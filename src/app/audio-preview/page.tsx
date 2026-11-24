import VoicePreviewAudio from "../../components/voice-preview-audio";
import preview from "../../modules/learning/voice-preview-content.json";
export default function AudioPreviewPage(){return <main className="voice-preview-page" data-voice-comparison>
  <a className="voice-back" href="/">← 回到知英语</a>
  <p className="eyebrow">声音也应该让学习轻松一点</p><h1>选一个愿意跟读的声音。</h1>
  <p>用相同的单词和句子比较。这里是试听样本，尚未替换正式学习音频。</p>
  <div className="voice-preview-grid">{preview.voices.map(voice=><section key={voice.id} className="goal-panel" aria-label={voice.name}>
    <p className="voice-sample-note">{voice.note}</p><h2>{voice.name}</h2>
    {voice.samples.length ? voice.samples.map(sample=><div key={sample.kind} className="voice-sample"><p lang="en">{sample.text}</p><VoicePreviewAudio src={sample.src} label={`${voice.name} · ${sample.kind==='word'?'单词':'句子'}`} /></div>) : <p role="status">样本正在生成，完成后可在这里试听。</p>}
  </section>)}</div>
  <p className="scope-note">请留意自然度、重音、停顿和尾音。声音更顺耳，也需要核对有没有漏词或读错。</p>
</main>;}
