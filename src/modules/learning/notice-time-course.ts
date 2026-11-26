import { listeningNotices } from "./listening";
import type { SkillRecord } from "./skills";
export const noticeTimeCourse = {
  id: "notice-time-v1", title: "听懂通知中更改后的时间", minutes: 8,
  guidedNoticeId: "art-club-change", guidedTaskId: "listen-art-time",
  checkNoticeId: "park-volunteers", checkTaskId: "listen-volunteer-time",
  words: [{en:"start / meet",zh:"开始 / 集合"},{en:"not",zh:"不是，用来排除一个时间"},{en:"twenty / thirty",zh:"20 / 30（分钟）"}],
} as const;
export function noticeTimeMaterial(stage: "guided" | "check") {
  const notice = listeningNotices.find(n=>n.id===(stage==="guided"?noticeTimeCourse.guidedNoticeId:noticeTimeCourse.checkNoticeId))!;
  const question = notice.questions.find(q=>q.id===(stage==="guided"?noticeTimeCourse.guidedTaskId:noticeTimeCourse.checkTaskId))!;
  return {notice,question,audio:`/audio/listening-notices/${notice.id}.m4a`};
}
export function noticeTimeProgress(records: readonly SkillRecord[], now: number) {
  const eligible = records.filter(r=>r.kind==="listening" && typeof r.correct==="boolean" && Date.parse(r.at)<=now &&
    (r.taskId===noticeTimeCourse.guidedTaskId && r.roundId?.startsWith(`${noticeTimeCourse.id}:guided:`) || r.taskId===noticeTimeCourse.checkTaskId && r.roundId?.startsWith(`${noticeTimeCourse.id}:check:`)));
  const latest = (stage:"guided"|"check") => eligible.filter(r=>r.roundId!.startsWith(`${noticeTimeCourse.id}:${stage}:`)).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at)||Number(a.correct)-Number(b.correct)||Number(b.assisted)-Number(a.assisted)||b.id.localeCompare(a.id))[0]??null;
  const guided=latest("guided"),check=latest("check");
  const nextReviewAt=check?Date.parse(check.at)+86400000:null;
  const due=nextReviewAt!==null&&now>=nextReviewAt;
  const resume=!!guided&&(!check||Date.parse(guided.at)>Date.parse(check.at));
  const day=(at:number)=>new Date(at+8*3600000).toISOString().slice(0,10);
  return {guided,check,due,resume,nextReviewAt,today:!!check&&day(Date.parse(check.at))===day(now),
    evidence:resume?"引导练习已保存，接下来换段通知，试着自己听。":!check?"尚未完成本课检查；可以先学，也可以直接试一题。":check.assisted?"上次借助文字帮助完成，下一次试着不看稿。":check.correct?"上次未看稿答对；还需隔一段时间再检验。":"上次最终时间还没听准，先看清否定的是哪个时间。"};
}
