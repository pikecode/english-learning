import {
  claimLearningAudio,
  listenForOtherAudio,
  type LearningAudioOwner,
} from "../learning/audio-control";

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
    if (options.playbackRate) clip.playbackRate = options.playbackRate;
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
