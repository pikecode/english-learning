"use client";

export type StudyIconName =
  | "words"
  | "word-form"
  | "sentences"
  | "grammar"
  | "passages"
  | "course"
  | "mini-mock"
  | "skills"
  | "trophy"
  | "flame"
  | "star"
  | "check"
  | "shield"
  | "compass";

const iconPaths: Record<StudyIconName, string> = {
  words: "M4 6.5A2.5 2.5 0 0 1 6.5 4H20v14H6.5A2.5 2.5 0 0 0 4 20.5V6.5Zm0 14A2.5 2.5 0 0 1 6.5 18H20",
  "word-form": "M4 7h10M4 12h7M4 17h10M16 9l4 3-4 3",
  sentences: "M4 6h16M4 12h10m-10 6h14m3-7-2.5 2.5L17 16",
  grammar: "M12 3 4 7v6c0 5 3.4 7.8 8 9 4.6-1.2 8-4 8-9V7l-8-4Zm-2.5 9.2 1.8 1.8 3.7-4",
  passages: "M5 4h14a1 1 0 0 1 1 1v14l-4-2-4 2-4-2-4 2V5a1 1 0 0 1 1-1Zm3 5h8M8 13h6",
  course: "M4 10v4a2 2 0 0 0 2 2h2l5 4V4l-5 4H6a2 2 0 0 0-2 2Zm13.5-2.5a5 5 0 0 1 0 9",
  "mini-mock": "M9 3h6m-3 4v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
  skills: "M4 5h7v6H4V5Zm9 0h7v6h-7V5ZM4 13h7v6H4v-6Zm9 0h7v6h-7v-6Z",
  trophy: "M8 4h8v5a4 4 0 0 1-8 0V4Zm-4 1h4v3a3 3 0 0 1-4-3Zm16 0h-4v3a3 3 0 0 0 4-3ZM12 13v5m-4 2h8",
  flame: "M12 3c2.5 3.2 5 5.4 5 9a5 5 0 1 1-10 0c0-2.1 1-4 2.3-5.6.3 1.4 1.1 2.2 2 2.4-.2-2 .2-3.9.7-5.8Z",
  star: "m12 3.5 2.6 5.3 5.9.9-4.3 4.2 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.2 5.9-.9L12 3.5Z",
  check: "m5 12.5 4.5 4.5L19 7.5",
  shield: "M12 3 5 6v6c0 4.5 3 7.6 7 9 4-1.4 7-4.5 7-9V6l-7-3Z",
  compass: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.2-12.2-1.8 4.6-4.6 1.8 1.8-4.6 4.6-1.8Z",
};

export default function StudyIcon({
  name,
  size = 18,
  filled = false,
}: {
  name: StudyIconName;
  size?: number;
  filled?: boolean;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={filled ? "currentColor" : "none"}
      stroke="currentColor"
      strokeWidth={1.85}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}
