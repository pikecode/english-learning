export const questionTimeLimit = 3600000;

export class QuestionPageClock {
  private known: boolean;
  private elapsed = 0;
  private since: number | null;
  private last: number;
  constructor(known: boolean, at: number, active: boolean) {
    this.known = known && Number.isFinite(at) && at >= 0;
    this.last = at;
    this.since = this.known && active ? at : null;
  }
  private observe(at: number) {
    if (!Number.isFinite(at) || at < 0 || at < this.last) { this.known = false; this.since = null; }
    this.last = at;
    return this.known;
  }
  read(at: number): number | null {
    if (!this.observe(at)) return null;
    return Math.round(Math.min(questionTimeLimit, this.elapsed + (this.since === null ? 0 : at - this.since)));
  }
  pause(at: number) {
    if (!this.observe(at)) return;
    if (this.since !== null) this.elapsed = Math.min(questionTimeLimit, this.elapsed + at - this.since);
    this.since = null;
  }
  resume(at: number) {
    if (this.observe(at) && this.since === null) this.since = at;
  }
  finish(at: number): number | null { this.pause(at); return this.read(at); }
}

export function timelineForegroundTime(entries: Pick<PerformanceEntry, "name" | "startTime">[], at: number): number | null {
  if (!entries.length || !Number.isFinite(at) || at < 0) return null;
  let total = 0, previous = -1;
  for (let index = 0; index < entries.length; index++) {
    const entry = entries[index], end = entries[index + 1]?.startTime ?? at;
    if (!["visible", "hidden"].includes(entry.name) || !Number.isFinite(entry.startTime) || entry.startTime < 0 || entry.startTime < previous || end < entry.startTime || end > at) return null;
    if (entry.name === "visible") total += end - entry.startTime;
    previous = entry.startTime;
  }
  return total;
}
