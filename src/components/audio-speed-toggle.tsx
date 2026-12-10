"use client";
import { useEffect, useState } from "react";
import {
  readAudioSpeed,
  subscribeAudioSpeed,
  writeAudioSpeed,
  type AudioSpeed,
} from "../modules/client/audio-player";

export default function AudioSpeedToggle({
  disabled = false,
}: {
  disabled?: boolean;
}) {
  const [speed, setSpeed] = useState<AudioSpeed>(1);

  useEffect(() => {
    setSpeed(readAudioSpeed());
    return subscribeAudioSpeed(setSpeed);
  }, []);

  function toggle() {
    const next: AudioSpeed = speed === 1 ? 0.8 : 1;
    setSpeed(next);
    writeAudioSpeed(next);
  }

  return (
    <button
      type="button"
      className={`secondary audio-speed-toggle${speed === 0.8 ? " is-slow" : ""}`}
      aria-pressed={speed === 0.8}
      aria-label={speed === 0.8 ? "当前慢速 0.8 倍，点击切回常速" : "当前常速，点击切到慢速 0.8 倍"}
      disabled={disabled}
      onClick={toggle}
    >
      {speed === 0.8 ? "慢速 0.8×" : "常速 1.0×"}
    </button>
  );
}
