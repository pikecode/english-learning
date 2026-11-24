export type LearningAudioOwner = "wordbank" | "passage" | "skills";
const eventName = "english-learning-audio-start";
export function claimLearningAudio(owner: LearningAudioOwner) {
  window.dispatchEvent(new CustomEvent(eventName, { detail: owner }));
}
export function listenForOtherAudio(owner: LearningAudioOwner, stop: () => void) {
  const handler = (event: Event) => {
    if ((event as CustomEvent<LearningAudioOwner>).detail !== owner) stop();
  };
  window.addEventListener(eventName, handler);
  return () => window.removeEventListener(eventName, handler);
}
