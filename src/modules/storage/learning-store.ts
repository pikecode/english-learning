export const learningChangeEvent = "english-learning-change";
export function writeLearningItem(key: string, value: string) {
  localStorage.setItem(key, value);
  window.dispatchEvent(new Event(learningChangeEvent));
}
export function removeLearningItem(key: string) {
  localStorage.removeItem(key);
  window.dispatchEvent(new Event(learningChangeEvent));
}
