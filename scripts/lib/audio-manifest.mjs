import { createHash } from "node:crypto";
export const audioDigest = (data) =>
  createHash("sha256").update(data).digest("hex");
export const audioFingerprint = (text, audio) => audio.generator === "voicebox"
  ? audioDigest(JSON.stringify([2, text, audio.generator, audio.engine, audio.voice, audio.speed, audio.modelRevision, audio.backendFingerprint, audio.sampleRate, audio.encoding, audio.normalize]))
  : audioDigest(JSON.stringify([1, text, audio.voice, audio.rate, "aac-64000"]));
