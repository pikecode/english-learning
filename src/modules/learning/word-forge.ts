import { wordFormTasks } from "./word-form";

type WordFormTask = (typeof wordFormTasks)[number];

export type ForgeShiftId = "foundation" | "derivation" | "mixed";

export interface ForgeOption {
  text: string;
  tag: string;
  isCorrect: boolean;
  consequence: string;
}

export interface ForgeOrder {
  taskId: string;
  baseWord: string;
  baseMeaning: string;
  category: WordFormTask["category"];
  categoryLabel: string;
  template: string;
  translation: string;
  modelAnswer: string;
  explanation: string;
  customerRole: string;
  options: ForgeOption[];
}

export interface ForgeShiftInfo {
  id: ForgeShiftId;
  title: string;
  subtitle: string;
  count: number;
}

export const forgeShifts: readonly ForgeShiftInfo[] = [
  {
    id: "foundation",
    title: "基础零件班",
    subtitle: "名词复数 · 代词格 · 动词变形（初一打底必拿分）",
    count: 5,
  },
  {
    id: "derivation",
    title: "词缀炼金班",
    subtitle: "形/副/名派生 · 比较级最高级（中考高频 8 分）",
    count: 5,
  },
  {
    id: "mixed",
    title: "全题库随机单",
    subtitle: "从 100 道上海中考词形题库随机派单，越拼越熟",
    count: 5,
  },
];

const categoryLabels: Record<WordFormTask["category"], string> = {
  number: "名词单复数",
  pronoun: "代词变形",
  building: "词性派生",
  comparison: "比较/最高级",
  verb: "动词时态/形态",
};

const customerRoles = [
  "校报小记者",
  "话剧社编剧",
  "图书管理员",
  "运动会广播员",
  "科学社队长",
] as const;

function buildDistractors(task: WordFormTask, siblingAnswers: string[]): ForgeOption[] {
  const ans = task.modelAnswer;
  const base = task.baseWord;
  const used = new Set<string>([ans.toLowerCase()]);
  const distractors: ForgeOption[] = [];

  const pushOption = (text: string, tag: string, consequence: string) => {
    const clean = text.trim();
    if (!clean || used.has(clean.toLowerCase())) return;
    used.add(clean.toLowerCase());
    distractors.push({ text: clean, tag, isCorrect: false, consequence });
  };

  // 1. Base word untouched trap (super common Grade-7/9 mistake)
  if (base.toLowerCase() !== ans.toLowerCase()) {
    pushOption(
      base,
      "原形未变",
      `直接把原形 “${base}” 装进句子会语法打架——这里需要变形为 “${ans}” 才合身！`,
    );
  }

  // 2. Sibling real transformed form of the same baseWord (e.g. friendly vs friendship, careful vs carefully, better vs best)
  for (const sib of siblingAnswers) {
    if (distractors.length >= 2) break;
    pushOption(
      sib,
      "同词根易混形",
      `哎呀！“${sib}” 虽然也是 ${base} 的真身，但词性/用法和这句不搭，客人真正要的是 “${ans}”！`,
    );
  }

  // 3. Category-specific realistic learner misconceptions ("Failure as content")
  if (task.category === "number") {
    pushOption(
      `${base}s`,
      "硬加 -s",
      `零件卡壳啦！“${base}s” 是把不规则或特殊结尾词硬加 -s 的常见坑，正确复数是 “${ans}”。`,
    );
    pushOption(
      `${base}es`,
      "误加 -es",
      `这里不需要硬套 -es 尾巴，正确形式是 “${ans}”。`,
    );
  } else if (task.category === "pronoun") {
    const pronounPool = ["me", "him", "her", "them", "us", "my", "our", "their", "myself", "ourselves", "themselves", "his", "hers", "ours"];
    for (const p of pronounPool) {
      if (distractors.length >= 3) break;
      pushOption(
        p,
        "代词格错位",
        `人称或格位装反了！“${p}” 放进空里指代不清，这句该用 “${ans}”。`,
      );
    }
  } else if (task.category === "comparison") {
    pushOption(
      `more ${base}`,
      "误加 more",
      `多贴了一个 more 零件！短词或不规则词直接变形，这里要用 “${ans}”。`,
    );
    pushOption(
      `${base}er`,
      "规则硬拼 -er",
      `不能直接硬拼 “${base}er”，正确比较/最高级是 “${ans}”。`,
    );
    pushOption(
      `${base}est`,
      "规则硬拼 -est",
      `这里不是直接加 -est，看看句意，正确零件是 “${ans}”。`,
    );
  } else if (task.category === "verb") {
    pushOption(
      `${base}ed`,
      "硬套 -ed",
      `动词时态零件错位！这里不能直接硬拼 “${base}ed”，应选 “${ans}”。`,
    );
    pushOption(
      `${base}ing`,
      "误用 -ing",
      `装上 “${base}ing” 句子时态会跑偏，这句主语和语境需要 “${ans}”。`,
    );
    pushOption(
      `${base}s`,
      "误用三单 -s",
      `主语和时态跟 “${base}s” 对不上号，正确形式是 “${ans}”。`,
    );
  } else {
    // building (word derivation)
    pushOption(
      `${base}ly`,
      "误贴副词 -ly",
      `贴了 -ly 变成副词，但这个空位不需要副词，正确词形是 “${ans}”。`,
    );
    pushOption(
      `${base}ful`,
      "误贴形容词 -ful",
      `“${base}ful” 拼出来的词性或含义跑偏了，客人要的是 “${ans}”。`,
    );
    pushOption(
      `${base}ness`,
      "误贴名词 -ness",
      `硬贴 -ness 造不出这句要的词，正确拼装结果是 “${ans}”。`,
    );
  }

  // Fallback from other tasks in same category if still < 3
  for (const other of wordFormTasks) {
    if (distractors.length >= 3) break;
    if (other.category === task.category) {
      pushOption(
        other.modelAnswer,
        "临近零件",
        `这个零件属于 “${other.baseWord}”，装到 “${base}” 的单子上会串台，正确是 “${ans}”。`,
      );
    }
  }

  return distractors.slice(0, 3);
}

function deterministicShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = (seed * 1664525 + 1013904223) >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (s * 1664525 + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function buildWordForgeOrders(
  shiftId: ForgeShiftId,
  roundIndex = 0,
): ForgeOrder[] {
  const safeRound = Math.max(0, Math.floor(Number.isFinite(roundIndex) ? roundIndex : 0));
  const pool =
    shiftId === "foundation"
      ? wordFormTasks.filter((t) =>
          t.category === "number" || t.category === "pronoun" || t.category === "verb",
        )
      : shiftId === "derivation"
        ? wordFormTasks.filter((t) =>
            t.category === "building" || t.category === "comparison",
          )
        : wordFormTasks;

  const byBase = new Map<string, string[]>();
  for (const t of wordFormTasks) {
    const key = t.baseWord.toLowerCase();
    const list = byBase.get(key) ?? [];
    if (!list.includes(t.modelAnswer)) list.push(t.modelAnswer);
    byBase.set(key, list);
  }

  const count = 5;
  const shift = ((safeRound * count) % pool.length + pool.length) % pool.length;
  const rotated = [...pool.slice(shift), ...pool.slice(0, shift)];
  const picked: WordFormTask[] = [];
  const usedBase = new Set<string>();
  for (const t of rotated) {
    if (picked.length >= count) break;
    if (usedBase.has(t.baseWord.toLowerCase())) continue;
    usedBase.add(t.baseWord.toLowerCase());
    picked.push(t);
  }
  for (const t of rotated) {
    if (picked.length >= count) break;
    if (!picked.includes(t)) picked.push(t);
  }

  return picked.map((task, idx) => {
    const siblings = (byBase.get(task.baseWord.toLowerCase()) ?? []).filter(
      (a) => a.toLowerCase() !== task.modelAnswer.toLowerCase(),
    );
    const wrongOptions = buildDistractors(task, siblings);
    const correctOption: ForgeOption = {
      text: task.modelAnswer,
      tag: categoryLabels[task.category],
      isCorrect: true,
      consequence: `精准交付！“${task.baseWord} → ${task.modelAnswer}” 完美嵌入句子！`,
    };
    const options = deterministicShuffle(
      [correctOption, ...wrongOptions],
      safeRound * 31 + idx * 17 + task.id.length,
    );
    return {
      taskId: task.id,
      baseWord: task.baseWord,
      baseMeaning: task.baseMeaning,
      category: task.category,
      categoryLabel: categoryLabels[task.category],
      template: task.template,
      translation: task.translation,
      modelAnswer: task.modelAnswer,
      explanation: task.explanation,
      customerRole: customerRoles[(safeRound + idx) % customerRoles.length],
      options,
    };
  });
}
