import { noticeListeningTasks, type ListeningTask } from "./listening";
import { textReadingTasks, type ReadingTask } from "./reading";
export const listeningTasks: ListeningTask[] = [
  {
    id: "after-school",
    audio: "/audio/school-team/sentence-2.m4a",
    sentence: "I practise after school.",
    translation: "我放学后练习。",
    template: "I ____ after school.",
    answers: ["practise", "practice"],
    explanation: "practise 表示练习，after school 表示放学后。",
  },
  {
    id: "borrow-book",
    audio: "/audio/library/sentence-1.m4a",
    sentence: "I borrow a book about animals.",
    translation: "我借一本关于动物的书。",
    template: "I ____ a book about animals.",
    answers: ["borrow"],
    explanation: "borrow 表示借入，about animals 表示关于动物的。",
  },
  {
    id: "save-resources",
    audio: "/audio/green-school/sentence-1.m4a",
    sentence: "We save paper and water.",
    translation: "我们节约纸和水。",
    template: "We ____ paper and water.",
    answers: ["save"],
    explanation: "save 在这里表示节约。",
  },
  {
    id: "carry-books",
    audio: "/audio/community-help/sentence-1.m4a",
    sentence: "I carry books for older people.",
    translation: "我为年长的人搬书。",
    template: "I ____ books for older people.",
    answers: ["carry"],
    explanation: "carry 表示搬或提，older people 表示年长的人。",
  },
  ...noticeListeningTasks,
];
export const schoolActivities = [
  {
    activity: "Basketball",
    time: "Tuesday, 4:00–5:00 p.m.",
    place: "School playground",
    rule: "Sign up by Monday",
    translation: {
      activity: "篮球",
      time: "星期二，下午 4 点到 5 点",
      place: "学校操场",
      rule: "最迟在星期一报名",
    },
  },
  {
    activity: "Reading club",
    time: "Thursday, 4:00–5:00 p.m.",
    place: "School library",
    rule: "Bring a book",
    translation: {
      activity: "读书社团",
      time: "星期四，下午 4 点到 5 点",
      place: "学校图书馆",
      rule: "带一本书",
    },
  },
];
export const readingTasks: ReadingTask[] = [
  {
    id: "basketball-place",
    skill: "detail",
    question: "篮球活动在哪里举行？",
    choices: ["School library", "School playground", "Music room"],
    answer: 1,
    explanation:
      "Basketball 这一行的 Time and place 栏写着 School playground。",
    success: "地点找对了",
  },
  {
    id: "basketball-signup",
    skill: "detail",
    question: "想参加篮球活动，最迟应在星期几报名？",
    choices: ["Monday", "Tuesday", "Thursday"],
    answer: 0,
    explanation: "Sign up by Monday 表示最迟在星期一报名。",
    success: "报名时间找对了",
  },
  {
    id: "reading-bring",
    skill: "detail",
    question: "参加读书活动需要带什么？",
    choices: ["A ball", "A book", "A bicycle"],
    answer: 1,
    explanation: "Reading club 的规则是 Bring a book，即带一本书。",
    success: "活动准备找对了",
  },
  {
    id: "thursday-activity",
    skill: "integration",
    question: "星期四下午四点可以参加哪项活动？",
    choices: ["Basketball", "Swimming", "Reading club"],
    answer: 2,
    explanation: "Reading club 的活动时间是 Thursday, 4:00–5:00 p.m.。",
    success: "活动信息找对了",
  },
  ...textReadingTasks,
];
export const writingTasks = [
  {
    id: "recommend-activity",
    title: "推荐一项学校活动",
    prompt:
      "给朋友 Alex 写一则 30～50 词的英文消息，推荐一项学校活动。介绍活动、说明时间地点，并给出一个推荐理由。",
    checklist: ["我介绍了推荐的活动", "我写清了时间和地点", "我说明了推荐理由"],
    support:
      "I recommend ... / It is on ... at ... / You can ... / I think you will enjoy it because ...",
    supportLines: [
      { en: "I recommend ...", zh: "我推荐……（先说推荐的活动）" },
      {
        en: "It is on ... at ...",
        zh: "活动在……（填日期）……（填时间或地点）举行。",
      },
      { en: "You can ...", zh: "你可以……（说明能做的事情）" },
      {
        en: "I think you will enjoy it because ...",
        zh: "我想你会喜欢，因为……（给出理由）",
      },
    ],
  },
  {
    id: "healthy-habits",
    title: "分享健康生活建议",
    prompt:
      "朋友 Alex 最近总觉得疲倦。写一则 30～50 词的英文消息，表达关心，给出两条日常生活建议，并解释其中一条建议的理由。",
    checklist: [
      "我表达了对朋友的关心",
      "我给出了两条日常建议",
      "我解释了其中一条建议的理由",
    ],
    support:
      "I am sorry to hear ... / You should ... / It is a good idea to ... / This can help you ...",
    supportLines: [
      { en: "I am sorry to hear ...", zh: "听说……，我感到难过。（表达关心）" },
      { en: "You should ...", zh: "你应该……（给出建议）" },
      {
        en: "It is a good idea to ...",
        zh: "……是个好主意。（说明另一条建议）",
      },
      { en: "This can help you ...", zh: "这可以帮助你……（解释理由）" },
    ],
  },
  {
    id: "museum-plan",
    title: "邀请朋友参观博物馆",
    prompt:
      "写一则 30～50 词的英文消息，邀请 Alex 周末参观博物馆。说明见面的时间地点、计划做什么，以及希望他带什么。",
    checklist: [
      "我说明了见面的时间和地点",
      "我介绍了参观计划",
      "我说明了需要携带的物品",
    ],
    support:
      "Would you like to ...? / Let's meet at ... / We can ... / Please bring ...",
    supportLines: [
      { en: "Would you like to ...?", zh: "你愿意……吗？（发出邀请）" },
      { en: "Let's meet at ...", zh: "我们在……见面吧。（说明时间或地点）" },
      { en: "We can ...", zh: "我们可以……（介绍参观计划）" },
      { en: "Please bring ...", zh: "请带上……（说明需要携带的物品）" },
    ],
  },
];
