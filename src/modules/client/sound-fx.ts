"use client";

export const soundFxKey = "english-sound-fx-v1";
export const soundFxEvent = "english-sound-fx-change";

let sharedCtx: AudioContext | null = null;

export function isSoundFxEnabled(): boolean {
  try {
    return localStorage.getItem(soundFxKey) !== "off";
  } catch {
    return true;
  }
}

export function setSoundFxEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(soundFxKey, enabled ? "on" : "off");
    window.dispatchEvent(new Event(soundFxEvent));
  } catch {
    /* Non-critical preference */
  }
}

function getContext(): AudioContext | null {
  if (typeof window === "undefined" || !isSoundFxEnabled()) return null;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!sharedCtx) sharedCtx = new AudioCtx();
    if (sharedCtx.state === "suspended") {
      void sharedCtx.resume().catch(() => {});
    }
    return sharedCtx;
  } catch {
    return null;
  }
}

function playNotes(notes: readonly { freq: number; delay: number; dur: number; peak: number }[]) {
  const ctx = getContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    for (const note of notes) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "triangle";
      osc.frequency.setValueAtTime(note.freq, now + note.delay);
      gain.gain.setValueAtTime(0.0001, now + note.delay);
      gain.gain.linearRampToValueAtTime(note.peak, now + note.delay + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + note.delay + note.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + note.delay);
      osc.stop(now + note.delay + note.dur + 0.02);
    }
  } catch {
    /* Ignore audio context errors in restricted environments */
  }
}

/** Crisp two-note positive chime when answering a question correctly. */
export function playCorrectChime(): void {
  playNotes([
    { freq: 523.25, delay: 0, dur: 0.14, peak: 0.09 },
    { freq: 659.25, delay: 0.08, dur: 0.2, peak: 0.1 },
  ]);
}

/** Uplifting major-triad fanfare for rank-up, badge unlock, or 3/3 daily clear. */
export function playUnlockFanfare(): void {
  playNotes([
    { freq: 523.25, delay: 0, dur: 0.15, peak: 0.09 },
    { freq: 659.25, delay: 0.08, dur: 0.15, peak: 0.1 },
    { freq: 783.99, delay: 0.16, dur: 0.18, peak: 0.1 },
    { freq: 1046.5, delay: 0.25, dur: 0.34, peak: 0.11 },
  ]);
}
