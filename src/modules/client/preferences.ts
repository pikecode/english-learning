const instantChoiceKey = "english-instant-choice-v1";
const legacyInstantChoiceKey = "english-wordbank-instant-choice-v1";
const instantChoiceEvent = "english-instant-choice-change";

export function readInstantChoice(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    const value = localStorage.getItem(instantChoiceKey);
    if (value !== null) return value === "on";
    return localStorage.getItem(legacyInstantChoiceKey) === "on";
  } catch {
    return false;
  }
}

export function writeInstantChoice(enabled: boolean) {
  try {
    localStorage.setItem(instantChoiceKey, enabled ? "on" : "off");
  } catch {
    /* Optional device preference. */
  }
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent<boolean>(instantChoiceEvent, { detail: enabled }),
    );
  }
}

export function subscribeInstantChoice(
  listener: (enabled: boolean) => void,
): () => void {
  if (typeof window === "undefined") return () => {};
  const onCustom = (event: Event) =>
    listener(Boolean((event as CustomEvent<boolean>).detail));
  const onStorage = (event: StorageEvent) => {
    if (
      event.key === instantChoiceKey ||
      event.key === legacyInstantChoiceKey
    )
      listener(readInstantChoice());
  };
  window.addEventListener(instantChoiceEvent, onCustom);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(instantChoiceEvent, onCustom);
    window.removeEventListener("storage", onStorage);
  };
}
