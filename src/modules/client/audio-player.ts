import {
  claimLearningAudio,
  listenForOtherAudio,
  type LearningAudioOwner,
} from "../learning/audio-control";

export type AudioSpeed = 0.8 | 1;
const audioSpeedKey = "english-audio-speed-v1";
const audioSpeedEvent = "english-audio-speed-change";

export function readAudioSpeed(): AudioSpeed {
  try {
    return typeof localStorage !== "undefined" &&
      localStorage.getItem(audioSpeedKey) === "0.8"
      ? 0.8
      : 1;
  } catch {
    return 1;
  }
}

export function writeAudioSpeed(speed: AudioSpeed) {
  try {
    localStorage.setItem(audioSpeedKey, String(speed));
  } catch {
    /* Non-critical playback preference; keep working without storage. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent<AudioSpeed>(audioSpeedEvent, { detail: speed }));
  }
}

export function subscribeAudioSpeed(listener: (speed: AudioSpeed) => void): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = (event: Event) => {
    const detail = (event as CustomEvent<AudioSpeed>).detail;
    listener(detail === 0.8 ? 0.8 : 1);
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === audioSpeedKey) listener(readAudioSpeed());
  };
  window.addEventListener(audioSpeedEvent, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(audioSpeedEvent, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}

/**
 * Lightweight single-clip audio controller with channel coordination, timeout
 * protection, and deterministic stale-callback suppression.
 */
export class ManagedAudioClip {
  private audio: HTMLAudioElement | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private token = 0;
  private unsubscribe: () => void;

  constructor(
    private readonly source: LearningAudioOwner,
    private readonly onStateChange?: (playing: boolean) => void,
  ) {
    this.unsubscribe =
      typeof window !== "undefined"
        ? listenForOtherAudio(source, () => this.stop())
        : () => {};
  }

  play(
    url: string,
    options: {
      timeoutMs?: number;
      playbackRate?: number;
      onEnded?: () => void;
      onError?: (error?: unknown) => void;
    } = {},
  ) {
    claimLearningAudio(this.source);
    this.stop();
    const run = this.token;
    const clip = new Audio(url);
    clip.playbackRate = options.playbackRate ?? readAudioSpeed();
    this.audio = clip;
    this.onStateChange?.(true);

    const fail = (error?: unknown) => {
      if (run !== this.token) return;
      this.stop();
      options.onError?.(error);
    };

    clip.onended = () => {
      if (run !== this.token) return;
      if (this.timer) clearTimeout(this.timer);
      this.timer = null;
      this.onStateChange?.(false);
      options.onEnded?.();
    };
    clip.onerror = () => fail();
    this.timer = setTimeout(() => fail(), options.timeoutMs ?? 20000);
    void clip.play().catch(fail);
  }

  stop() {
    this.token++;
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    if (this.audio) {
      this.audio.onended = null;
      this.audio.onerror = null;
      this.audio.pause();
    }
    this.onStateChange?.(false);
  }

  dispose() {
    this.stop();
    this.unsubscribe();
    this.audio = null;
  }
}
