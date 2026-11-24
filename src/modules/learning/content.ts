import additionalReview from "./additional-review.json";
import grammarLessons from "./grammar-lessons.json";
export interface Question {
  prompt: string;
  choices: string[];
  answer: number;
  explanation: string;
  hint: string;
  translation?: string;
  wordMeanings?: Record<string, string>;
}
export interface Lesson {
  id: string;
  title: string;
  category: string;
  domain?: string;
  prerequisites?: string[];
  goal: string;
  explanation: string;
  example: string;
  exampleTranslation?: string;
  sourceEntryIds?: string[];
  warning: string;
  practice: Question[];
  review: Question[];
}
const lessonContent: Lesson[] = [
  ...(grammarLessons as Lesson[]),
  {
    id: "since-for",
    domain: "动词时态",
    prerequisites: ["present-perfect", "time-prepositions"],
    title: "since 与 for",
    category: "语法 · 现在完成时",
    goal: "分清时间起点和持续时长",
    explanation:
      "since 后面接时间起点，for 后面接持续的一段时间。观察时间表达，再决定用哪个词。",
    example: "I have lived here since 2020. / I have lived here for six years.",
    warning: "three years 是一段时长，要用 for。",
    practice: [
      {
        prompt: "She has studied English ___ five years.",
        translation: "她已经学了五年英语。",
        choices: ["since", "for"],
        answer: 1,
        explanation: "five years 表示持续五年，所以用 for。",
        hint: "five years 是起点还是一段时长？",
      },
      {
        prompt: "We have been friends ___ last summer.",
        translation: "我们从去年夏天开始就是朋友了。",
        choices: ["for", "since"],
        answer: 1,
        explanation: "last summer 表示友谊开始的时间点，所以用 since。",
        hint: "从去年夏天开始。",
      },
    ],
    review: [
      {
        prompt: "He has worked here ___ March.",
        translation: "他从三月起就在这里工作。",
        choices: ["since", "for"],
        answer: 0,
        explanation: "March 是起始时间点。",
        hint: "月份可以表示起点。",
      },
      {
        prompt: "I have known her ___ ten years.",
        translation: "我已经认识她十年了。",
        choices: ["since", "for"],
        answer: 1,
        explanation: "ten years 表示一段持续时间。",
        hint: "想想 ten years 的长度。",
      },
    ],
  },
  {
    id: "decide",
    domain: "构词与搭配",
    prerequisites: ["infinitives"],
    title: "decide 的词形与搭配",
    category: "词汇 · 决定",
    goal: "会用 decide to do 和 make a decision",
    explanation:
      "decide 是动词，后面可以接 to 加动词原形。decision 是名词，常见搭配是 make a decision。",
    example: "We decided to walk home. / It was a difficult decision.",
    warning: "decide to 后面使用动词原形。",
    practice: [
      {
        prompt: "They decided ___ the museum.",
        translation: "他们决定参观博物馆。",
        choices: ["visiting", "to visit", "visit"],
        answer: 1,
        explanation: "decide to do 表示决定做某事。",
        hint: "回忆 decide 后面的结构。",
      },
      {
        prompt: "It is an important ___.",
        translation: "这是一个重要的决定。",
        choices: ["decide", "decision", "deciding"],
        answer: 1,
        explanation: "an important 后需要名词，使用 decision。",
        hint: "这里需要一个名词。",
      },
    ],
    review: [
      {
        prompt: "I decided ___ the school team.",
        translation: "我决定加入校队。",
        choices: ["joining", "join", "to join"],
        answer: 2,
        explanation: "使用 decided to join。",
        hint: "决定做某事是 decide to do。",
      },
      {
        prompt: "We need to make a ___ today.",
        translation: "我们今天需要作出一个决定。",
        choices: ["decision", "decide"],
        answer: 0,
        explanation: "make a decision 表示作出决定。",
        hint: "a 后面需要名词。",
      },
    ],
  },
  {
    id: "reported-order",
    domain: "句子连接",
    prerequisites: ["questions", "present-simple"],
    title: "宾语从句的语序",
    category: "语法 · 句子结构",
    goal: "在宾语从句中使用陈述语序",
    explanation:
      "疑问句作为另一个句子的宾语时，通常使用疑问词加主语加谓语的语序。",
    example: "Where does she live? → Do you know where she lives?",
    warning: "宾语从句中不保留 does she live 这样的疑问语序。",
    practice: [
      {
        prompt: "Do you know ___?",
        translation: "你知道车站在哪里吗？",
        choices: ["where is the station", "where the station is"],
        answer: 1,
        explanation: "宾语从句使用主语 the station 加谓语 is 的顺序。",
        hint: "先找主语，再找谓语。",
      },
      {
        prompt: "Please tell me ___ now.",
        translation: "请现在告诉我你需要什么。",
        choices: ["what you need", "what do you need"],
        answer: 0,
        explanation: "what 后接 you need，使用陈述语序。",
        hint: "这里不需要助动词 do。",
      },
    ],
    review: [
      {
        prompt: "Could you tell me ___?",
        translation: "你能告诉我他在哪里工作吗？",
        choices: ["where does he work", "where he works"],
        answer: 1,
        explanation: "从句主语 he 在谓语 works 前。",
        hint: "从句使用陈述语序。",
      },
      {
        prompt: "I wonder ___ every day.",
        translation: "我想知道她每天怎么去上学。",
        choices: ["how she goes to school", "how does she go to school"],
        answer: 0,
        explanation: "how 后接 she goes to school。",
        hint: "找到主语 she。",
      },
    ],
  },
];

export const lessons: Lesson[] = lessonContent.map((lesson) => ({
  ...lesson,
  review: [
    ...lesson.review,
    ...((additionalReview as Record<string, Question[]>)[lesson.id] ?? []),
  ],
}));
