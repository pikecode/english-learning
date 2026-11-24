import expansion from "./passage-expansion.json";
export const passages = [
  {
    id: "school-team",
    title: "加入学校球队",
    goal: "说说自己喜欢的运动和计划",
    words: [
      {
        word: "join",
        meaning: "加入",
      },
      {
        word: "team",
        meaning: "队，团队",
      },
      {
        word: "practise",
        meaning: "练习",
      },
    ],
    sentences: [
      {
        en: "I like basketball.",
        zh: "我喜欢篮球。",
      },
      {
        en: "I want to join the school team.",
        zh: "我想加入学校球队。",
      },
      {
        en: "I practise after school.",
        zh: "我放学后练习。",
      },
      {
        en: "I hope to play better.",
        zh: "我希望打得更好。",
      },
    ],
    transfer: {
      prompt: "把篮球换成足球，补全句子。",
      template: "I like ____.",
      answers: ["football", "soccer"],
      example: "I like football.",
    },
  },
  {
    id: "library",
    title: "去图书馆",
    goal: "描述一个简单的周末计划",
    words: [
      {
        word: "library",
        meaning: "图书馆",
      },
      {
        word: "borrow",
        meaning: "借入",
      },
      {
        word: "return",
        meaning: "归还",
      },
    ],
    sentences: [
      {
        en: "I go to the library on Saturdays.",
        zh: "我星期六去图书馆。",
      },
      {
        en: "I borrow a book about animals.",
        zh: "我借一本关于动物的书。",
      },
      {
        en: "I read it at home.",
        zh: "我在家读它。",
      },
      {
        en: "I return the book the next Saturday.",
        zh: "我下一个星期六归还这本书。",
      },
    ],
    transfer: {
      prompt: "把关于动物的书换成关于运动的书，补全句子。",
      template: "I borrow a book about ____.",
      answers: ["sports", "sport"],
      example: "I borrow a book about sports.",
    },
  },
  {
    id: "healthy-morning",
    title: "健康的早晨",
    goal: "描述日常饮食习惯",
    words: [
      {
        word: "early",
        meaning: "早地",
      },
      {
        word: "healthy",
        meaning: "健康的",
      },
      {
        word: "energy",
        meaning: "精力；能量",
      },
    ],
    sentences: [
      {
        en: "I get up early.",
        zh: "我早早起床。",
      },
      {
        en: "I drink water every morning.",
        zh: "我每天早晨喝水。",
      },
      {
        en: "I eat fruit for breakfast.",
        zh: "我早餐吃水果。",
      },
      {
        en: "A healthy breakfast gives me energy.",
        zh: "健康的早餐给我精力。",
      },
    ],
    transfer: {
      prompt: "把早晨换成晚上，补全句子。",
      template: "I drink water every ____.",
      answers: ["evening"],
      example: "I drink water every evening.",
    },
  },
  {
    id: "green-school",
    title: "让校园更环保",
    goal: "说出节约资源的简单行动",
    words: [
      {
        word: "keep",
        meaning: "保持",
      },
      {
        word: "save",
        meaning: "节约",
      },
      {
        word: "earth",
        meaning: "地球",
      },
    ],
    sentences: [
      {
        en: "We keep our school clean.",
        zh: "我们保持校园整洁。",
      },
      {
        en: "We save paper and water.",
        zh: "我们节约纸和水。",
      },
      {
        en: "We turn off the lights after class.",
        zh: "我们下课后关灯。",
      },
      {
        en: "Small actions help the Earth.",
        zh: "小小的行动帮助地球。",
      },
    ],
    transfer: {
      prompt: "把灯换成风扇，补全句子。",
      template: "We turn off the ____ after class.",
      answers: ["fan"],
      example: "We turn off the fan after class.",
    },
  },
  {
    id: "kind-friend",
    title: "关心一位朋友",
    goal: "理解情绪并表达关心",
    words: [
      {
        word: "sad",
        meaning: "难过的",
      },
      {
        word: "listen",
        meaning: "倾听",
      },
      {
        word: "talk",
        meaning: "交谈",
      },
    ],
    sentences: [
      {
        en: "My friend looks sad today.",
        zh: "我的朋友今天看起来难过。",
      },
      {
        en: "I ask her what happened.",
        zh: "我问她发生了什么。",
      },
      {
        en: "I listen and try to help.",
        zh: "我倾听并试着帮助。",
      },
      {
        en: "She feels better after our talk.",
        zh: "交谈后她感觉好些了。",
      },
    ],
    transfer: {
      prompt: "把难过换成开心，补全句子。",
      template: "My friend looks ____ today.",
      answers: ["happy"],
      example: "My friend looks happy today.",
    },
  },
  {
    id: "safe-road",
    title: "安全去上学",
    goal: "描述过马路时的安全行为",
    words: [
      {
        word: "cross",
        meaning: "穿过",
      },
      {
        word: "traffic",
        meaning: "交通",
      },
      {
        word: "rules",
        meaning: "规则",
      },
    ],
    sentences: [
      {
        en: "I walk to school with my friend.",
        zh: "我和朋友一起步行上学。",
      },
      {
        en: "We stop at the red light.",
        zh: "我们在红灯处停下。",
      },
      {
        en: "We look left and right before we cross.",
        zh: "过马路前我们左右看。",
      },
      {
        en: "We always follow the traffic rules.",
        zh: "我们总是遵守交通规则。",
      },
    ],
    transfer: {
      prompt: "把朋友换成妹妹或姐姐，补全句子。",
      template: "I walk to school with my ____.",
      answers: ["sister"],
      example: "I walk to school with my sister.",
    },
  },
  {
    id: "weekend-plan",
    title: "周末参观计划",
    goal: "表达将来的计划和期待",
    words: [
      {
        word: "museum",
        meaning: "博物馆",
      },
      {
        word: "visit",
        meaning: "参观",
      },
      {
        word: "science",
        meaning: "科学",
      },
    ],
    sentences: [
      {
        en: "I am going to visit a museum.",
        zh: "我打算参观博物馆。",
      },
      {
        en: "I will take a bus with my family.",
        zh: "我将和家人乘公交车。",
      },
      {
        en: "We will learn about science.",
        zh: "我们将学习科学知识。",
      },
      {
        en: "I hope we can have a good time.",
        zh: "我希望我们玩得愉快。",
      },
    ],
    transfer: {
      prompt: "把公交车换成火车，补全句子。",
      template: "I will take a ____ with my family.",
      answers: ["train"],
      example: "I will take a train with my family.",
    },
  },
  {
    id: "community-help",
    title: "一次社区帮忙",
    goal: "描述帮助他人的活动",
    words: [
      {
        word: "community",
        meaning: "社区",
      },
      {
        word: "carry",
        meaning: "搬；提",
      },
      {
        word: "share",
        meaning: "分享",
      },
    ],
    sentences: [
      {
        en: "On Sunday, I help at a community centre.",
        zh: "星期日我在社区中心帮忙。",
      },
      {
        en: "I carry books for older people.",
        zh: "我为年长的人搬书。",
      },
      {
        en: "We work together and share stories.",
        zh: "我们一起工作并分享故事。",
      },
      {
        en: "Helping others makes me happy.",
        zh: "帮助别人让我开心。",
      },
    ],
    transfer: {
      prompt: "把书换成包，补全句子。",
      template: "I carry ____ for older people.",
      answers: ["bags"],
      example: "I carry bags for older people.",
    },
  },
  ...expansion.passages,
];
export type Passage = (typeof passages)[number];
export interface PassageProgress {
  listened: number[];
  followed: number[];
  recalled: Record<string, "hinted" | "independent">;
  transfer: boolean;
  transferHelpUsed?: boolean;
  updatedAt: string;
  dueAt: string | null;
}
export type PassageState = Record<string, PassageProgress>;
export const newPassageProgress = (): PassageProgress => ({
  listened: [],
  followed: [],
  recalled: {},
  transfer: false,
  updatedAt: new Date().toISOString(),
  dueAt: null,
});
export function readPassageState(raw: string | null): PassageState {
  try {
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    if (
      parsed.version !== 1 ||
      !parsed.progress ||
      typeof parsed.progress !== "object"
    )
      return {};
    const result: PassageState = {};
    for (const passage of passages) {
      const value = parsed.progress[passage.id];
      if (!value) continue;
      const validIndices = (items: unknown): items is number[] =>
        Array.isArray(items) &&
        items.every(
          (i) => Number.isInteger(i) && i >= 0 && i < passage.sentences.length,
        );
      if (
        !validIndices(value.listened) ||
        !validIndices(value.followed) ||
        !value.recalled ||
        typeof value.recalled !== "object" ||
        typeof value.transfer !== "boolean" ||
        (value.transferHelpUsed !== undefined &&
          (typeof value.transferHelpUsed !== "boolean" ||
            (value.transferHelpUsed === false && !value.transfer))) ||
        !Number.isFinite(Date.parse(value.updatedAt)) ||
        !(value.dueAt === null || Number.isFinite(Date.parse(value.dueAt)))
      )
        continue;
      const validRecall = Object.entries(value.recalled).every(
        ([key, status]) =>
          /^\d+$/.test(key) &&
          Number(key) < passage.sentences.length &&
          ["hinted", "independent"].includes(String(status)),
      );
      if (validRecall) result[passage.id] = value;
    }
    return result;
  } catch {
    return {};
  }
}
export function readPassageStateStrict(raw: string | null): PassageState {
  if (raw === null) return {};
  let value;
  try { value = JSON.parse(raw); }
  catch { throw new Error("短文记录格式异常，请先导出备份核对。"); }
  if (!value || value.version !== 1 || !value.progress ||
      typeof value.progress !== "object" || Array.isArray(value.progress))
    throw new Error("短文记录格式异常，请先导出备份核对。");
  const loaded = readPassageState(raw);
  if (Object.keys(loaded).length !== Object.keys(value.progress).length)
    throw new Error("短文记录含无法识别的内容，请先导出备份核对。");
  return loaded;
}

export type PassageChange = Partial<Pick<PassageProgress,
  "listened" | "followed" | "recalled" | "transfer" | "transferHelpUsed" | "dueAt">>;
export function applyPassageChange(raw: string | null, passageId: string, change: PassageChange, at: string): PassageState {
  if (!passages.some(passage => passage.id === passageId)) throw new Error("未知短文");
  const latest = readPassageStateStrict(raw);
  const old = latest[passageId] ?? newPassageProgress();
  const next = {
    ...latest,
    [passageId]: {
      ...old, ...change,
      listened: [...new Set([...old.listened, ...(change.listened ?? [])])],
      followed: [...new Set([...old.followed, ...(change.followed ?? [])])],
      recalled: { ...old.recalled, ...change.recalled },
      transfer: old.transfer || change.transfer === true,
      transferHelpUsed: old.transferHelpUsed === true || change.transferHelpUsed === true
        ? true : old.transfer ? old.transferHelpUsed : change.transferHelpUsed,
      updatedAt: at,
    },
  };
  return readPassageStateStrict(JSON.stringify({ version: 1, progress: next }));
}

export interface PassageCheckEvent {
  id?: string; passageId: string; at: string; firstCorrect: boolean;
}
export function readPassageChecksStrict(raw: string | null): PassageCheckEvent[] {
  let events: unknown;
  try { events = JSON.parse(raw ?? "[]"); }
  catch { throw new Error("理解检查记录格式异常，请先导出备份核对。"); }
  const valid = (item: unknown): item is PassageCheckEvent => {
    if (!item || typeof item !== "object") return false;
    const value = item as PassageCheckEvent;
    return (value.id === undefined || (typeof value.id === "string" && value.id.length > 0)) &&
      passages.some(passage => passage.id === value.passageId) &&
      typeof value.at === "string" && Number.isFinite(Date.parse(value.at)) &&
      typeof value.firstCorrect === "boolean";
  };
  if (!Array.isArray(events) || !events.every(valid))
    throw new Error("理解检查记录格式异常，请先导出备份核对。");
  return events;
}
export function appendPassageCheck(raw: string | null, event: PassageCheckEvent & { id: string }): PassageCheckEvent[] {
  const events = readPassageChecksStrict(raw);
  readPassageChecksStrict(JSON.stringify([event]));
  if (!event.id) throw new Error("理解检查记录缺少标识。");
  const existing = events.find(item => item.id === event.id);
  if (existing) {
    if (existing.passageId !== event.passageId || existing.at !== event.at || existing.firstCorrect !== event.firstCorrect)
      throw new Error("理解检查记录冲突，请先导出备份核对。");
    return events;
  }
  return [...events, event];
}

export function maskTargets(text: string, words: Passage["words"]) {
  const targets = new Set(words.map((w) => w.word.toLowerCase()));
  return text.replace(/\b[a-z]+\b/gi, (word) =>
    targets.has(word.toLowerCase()) ? "____" : word,
  );
}

export interface PassageCursor {
  passageId: string;
  sentenceIndex: number;
  stage: number;
  wordIndex?: number;
  firstCheckCorrect?: boolean | null;
  introducedWords?: string[];
  revealed: boolean;
  firstWord: boolean;
}
export function readCursor(raw: string | null): PassageCursor | null {
  try {
    const value = JSON.parse(raw ?? "null");
    const passage = passages.find((p) => p.id === value?.passageId);
    if (
      !passage ||
      !Number.isInteger(value.sentenceIndex) ||
      value.sentenceIndex < 0 ||
      value.sentenceIndex >= passage.sentences.length ||
      !Number.isInteger(value.stage) ||
      value.stage < -1 ||
      value.stage > 5 ||
      typeof value.revealed !== "boolean" ||
      typeof value.firstWord !== "boolean"
    )
      return null;
    if (
      value.firstCheckCorrect !== undefined &&
      value.firstCheckCorrect !== null &&
      typeof value.firstCheckCorrect !== "boolean"
    )
      return null;
    if (value.introducedWords !== undefined) {
      const allowed = new Set(
        passage.sentences.flatMap(
          (sentence) => sentence.en.toLowerCase().match(/[a-z]+/g) ?? [],
        ),
      );
      if (
        !Array.isArray(value.introducedWords) ||
        value.introducedWords.length > allowed.size ||
        new Set(value.introducedWords).size !== value.introducedWords.length ||
        !value.introducedWords.every(
          (word: unknown) => typeof word === "string" && allowed.has(word),
        )
      )
        return null;
    }
    const wordCount =
      passage.sentences[value.sentenceIndex].en.match(/[a-z]+/gi)?.length ?? 0;
    if (
      value.wordIndex !== undefined &&
      (!Number.isInteger(value.wordIndex) ||
        value.wordIndex < 0 ||
        value.wordIndex >= wordCount)
    )
      return null;
    return value;
  } catch {
    return null;
  }
}
export const passageChecks = {
  ...expansion.checks,
  "school-team": {
    question: "Tom practises football every day. What does Tom do?",
    choices: ["每天练足球", "每天看足球比赛", "每天买足球"],
    answer: 0,
    explanation:
      "practises 表示练习。换了人物和运动，仍然可以根据动词理解句意。",
  },
  library: {
    question:
      "Amy borrows a book on Monday and returns it on Friday. 星期五 Amy 做什么？",
    choices: ["借一本书", "归还书", "买一本书"],
    answer: 1,
    explanation: "returns it 表示归还它，it 指前面的书。",
  },
  "healthy-morning": {
    question: "Lily eats fruit for breakfast. What does Lily eat?",
    choices: ["水果", "糖果", "米饭"],
    answer: 0,
    explanation: "fruit 表示水果，for breakfast 表示作为早餐。",
  },
  "green-school": {
    question: "Ben turns off the lights before he leaves. What does he do?",
    choices: ["开灯", "关灯", "买灯"],
    answer: 1,
    explanation: "turns off the lights 表示关灯。",
  },
  "kind-friend": {
    question: "Mia listens when her friend talks. What does Mia do?",
    choices: ["倾听朋友", "离开朋友", "责怪朋友"],
    answer: 0,
    explanation: "listens 表示倾听，when 引出朋友说话的情境。",
  },
  "safe-road": {
    question: "Leo stops at the red light. What does Leo do?",
    choices: ["加速跑过", "在红灯处停下", "闭眼过马路"],
    answer: 1,
    explanation: "stops at the red light 表示在红灯处停下。",
  },
  "weekend-plan": {
    question: "Anna will visit a museum tomorrow. When will Anna go?",
    choices: ["昨天", "今天以前", "明天"],
    answer: 2,
    explanation: "tomorrow 表示明天，will 表示将来。",
  },
  "community-help": {
    question: "Sam shares stories with older people. What does Sam share?",
    choices: ["食物", "故事", "衣服"],
    answer: 1,
    explanation: "shares stories 表示分享故事。",
  },
};
