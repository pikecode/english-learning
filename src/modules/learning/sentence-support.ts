import expansion from "./passage-expansion.json";
// Context-specific meanings for the current sample passages.
export const sentenceVocabulary: Record<string, string> = {
  ...expansion.vocabulary,
  i: "我",
  like: "喜欢",
  basketball: "篮球",
  want: "想要",
  to: "接动词表示要做的事；也可表示去往",
  join: "加入",
  the: "表示特指",
  school: "学校",
  team: "队",
  practise: "练习",
  after: "在……之后",
  hope: "希望",
  play: "打球",
  better: "更好地",
  go: "去",
  library: "图书馆",
  on: "在……上；也用于具体某一天前",
  saturdays: "每逢星期六",
  borrow: "借入",
  a: "一（个、本）",
  book: "书",
  about: "关于",
  animals: "动物",
  read: "阅读",
  it: "它（指前面提到的事物）",
  at: "在",
  home: "家",
  return: "归还",
  next: "下一个",
  saturday: "星期六",
  get: "获得；get up 表示起床",
  up: "向上；get up 表示起床",
  early: "早地",
  drink: "喝",
  water: "水",
  every: "每一",
  morning: "早晨",
  eat: "吃",
  fruit: "水果",
  for: "为了；表示对象或用途",
  breakfast: "早餐",
  healthy: "健康的",
  gives: "给（give 的第三人称单数）",
  me: "我（宾格）",
  energy: "精力；能量",
  we: "我们",
  keep: "保持",
  our: "我们的",
  clean: "干净的",
  save: "节约",
  paper: "纸",
  and: "和；并且",
  turn: "转动；turn off 表示关闭",
  off: "离开；turn off 表示关闭",
  lights: "灯（复数）",
  class: "课；班级",
  small: "小的",
  actions: "行动（复数）",
  help: "帮助",
  earth: "地球",
  my: "我的",
  friend: "朋友",
  looks: "看起来",
  sad: "难过的",
  today: "今天",
  ask: "问",
  her: "她（宾格）",
  what: "什么",
  happened: "发生了（过去式）",
  listen: "倾听",
  try: "尝试",
  she: "她",
  feels: "感觉（第三人称单数）",
  talk: "交谈",
  walk: "步行",
  with: "和……一起",
  stop: "停下",
  red: "红色的",
  light: "灯；光",
  look: "看",
  left: "左边",
  right: "右边",
  before: "在……之前",
  cross: "穿过",
  always: "总是",
  follow: "遵守；跟随",
  traffic: "交通",
  rules: "规则（复数）",
  am: "是（用于 I 后）",
  going: "去；be going to 表示打算",
  visit: "参观",
  museum: "博物馆",
  will: "将要",
  take: "乘坐；拿",
  bus: "公交车",
  family: "家人；家庭",
  learn: "学习",
  science: "科学",
  can: "能够",
  have: "有；have a good time 表示玩得愉快",
  good: "好的",
  time: "时间",
  sunday: "星期日",
  community: "社区",
  centre: "中心",
  carry: "搬；提",
  books: "书（复数）",
  older: "更年长的",
  people: "人们",
  work: "工作；忙碌",
  together: "一起",
  share: "分享",
  stories: "故事（复数）",
  helping: "帮助（动词 -ing 形式）",
  others: "别人",
  makes: "使；让",
  happy: "开心的",
};
export const sentenceChunks: Record<string, { en: string; zh: string }[]> = {
  ...expansion.chunks,
  "I like basketball.": [
    {
      en: "I like",
      zh: "我喜欢",
    },
    {
      en: "basketball",
      zh: "篮球",
    },
  ],
  "I want to join the school team.": [
    {
      en: "I want to",
      zh: "我想要",
    },
    {
      en: "join",
      zh: "加入",
    },
    {
      en: "the school team",
      zh: "学校球队",
    },
  ],
  "I practise after school.": [
    {
      en: "I practise",
      zh: "我练习",
    },
    {
      en: "after school",
      zh: "放学后",
    },
  ],
  "I hope to play better.": [
    {
      en: "I hope to",
      zh: "我希望",
    },
    {
      en: "play better",
      zh: "打得更好",
    },
  ],
  "I go to the library on Saturdays.": [
    {
      en: "I go to the library",
      zh: "我去图书馆",
    },
    {
      en: "on Saturdays",
      zh: "每逢星期六",
    },
  ],
  "I borrow a book about animals.": [
    {
      en: "I borrow a book",
      zh: "我借一本书",
    },
    {
      en: "about animals",
      zh: "关于动物的",
    },
  ],
  "I read it at home.": [
    {
      en: "I read it",
      zh: "我读这本书",
    },
    {
      en: "at home",
      zh: "在家里",
    },
  ],
  "I return the book the next Saturday.": [
    {
      en: "I return the book",
      zh: "我归还这本书",
    },
    {
      en: "the next Saturday",
      zh: "下一个星期六",
    },
  ],
  "I get up early.": [
    {
      en: "I get up",
      zh: "我起床",
    },
    {
      en: "early",
      zh: "很早",
    },
  ],
  "I drink water every morning.": [
    {
      en: "I drink water",
      zh: "我喝水",
    },
    {
      en: "every morning",
      zh: "每天早晨",
    },
  ],
  "I eat fruit for breakfast.": [
    {
      en: "I eat fruit",
      zh: "我吃水果",
    },
    {
      en: "for breakfast",
      zh: "作为早餐",
    },
  ],
  "A healthy breakfast gives me energy.": [
    {
      en: "A healthy breakfast",
      zh: "健康的早餐",
    },
    {
      en: "gives me energy",
      zh: "给我精力",
    },
  ],
  "We keep our school clean.": [
    {
      en: "We keep",
      zh: "我们保持",
    },
    {
      en: "our school clean",
      zh: "我们的学校干净",
    },
  ],
  "We save paper and water.": [
    {
      en: "We save",
      zh: "我们节约",
    },
    {
      en: "paper and water",
      zh: "纸和水",
    },
  ],
  "We turn off the lights after class.": [
    {
      en: "We turn off",
      zh: "我们关掉",
    },
    {
      en: "the lights",
      zh: "灯",
    },
    {
      en: "after class",
      zh: "下课后",
    },
  ],
  "Small actions help the Earth.": [
    {
      en: "Small actions",
      zh: "小小的行动",
    },
    {
      en: "help the Earth",
      zh: "帮助地球",
    },
  ],
  "My friend looks sad today.": [
    {
      en: "My friend looks sad",
      zh: "我的朋友看起来难过",
    },
    {
      en: "today",
      zh: "今天",
    },
  ],
  "I ask her what happened.": [
    {
      en: "I ask her",
      zh: "我问她",
    },
    {
      en: "what happened",
      zh: "发生了什么",
    },
  ],
  "I listen and try to help.": [
    {
      en: "I listen",
      zh: "我倾听",
    },
    {
      en: "and try to help",
      zh: "并试着帮助",
    },
  ],
  "She feels better after our talk.": [
    {
      en: "She feels better",
      zh: "她感觉好些了",
    },
    {
      en: "after our talk",
      zh: "在我们交谈后",
    },
  ],
  "I walk to school with my friend.": [
    {
      en: "I walk to school",
      zh: "我步行去上学",
    },
    {
      en: "with my friend",
      zh: "和我的朋友一起",
    },
  ],
  "We stop at the red light.": [
    {
      en: "We stop",
      zh: "我们停下",
    },
    {
      en: "at the red light",
      zh: "在红灯处",
    },
  ],
  "We look left and right before we cross.": [
    {
      en: "We look left and right",
      zh: "我们左右看",
    },
    {
      en: "before we cross",
      zh: "在过马路前",
    },
  ],
  "We always follow the traffic rules.": [
    {
      en: "We always follow",
      zh: "我们总是遵守",
    },
    {
      en: "the traffic rules",
      zh: "交通规则",
    },
  ],
  "I am going to visit a museum.": [
    {
      en: "I am going to",
      zh: "我打算",
    },
    {
      en: "visit a museum",
      zh: "参观博物馆",
    },
  ],
  "I will take a bus with my family.": [
    {
      en: "I will take a bus",
      zh: "我将乘公交车",
    },
    {
      en: "with my family",
      zh: "和家人一起",
    },
  ],
  "We will learn about science.": [
    {
      en: "We will learn",
      zh: "我们将学习",
    },
    {
      en: "about science",
      zh: "有关科学的知识",
    },
  ],
  "I hope we can have a good time.": [
    {
      en: "I hope",
      zh: "我希望",
    },
    {
      en: "we can have a good time",
      zh: "我们能玩得愉快",
    },
  ],
  "On Sunday, I help at a community centre.": [
    {
      en: "On Sunday",
      zh: "在星期日",
    },
    {
      en: "I help",
      zh: "我帮忙",
    },
    {
      en: "at a community centre",
      zh: "在社区中心",
    },
  ],
  "I carry books for older people.": [
    {
      en: "I carry books",
      zh: "我搬书",
    },
    {
      en: "for older people",
      zh: "为年长的人",
    },
  ],
  "We work together and share stories.": [
    {
      en: "We work together",
      zh: "我们一起工作",
    },
    {
      en: "and share stories",
      zh: "并分享故事",
    },
  ],
  "Helping others makes me happy.": [
    {
      en: "Helping others",
      zh: "帮助别人",
    },
    {
      en: "makes me happy",
      zh: "让我开心",
    },
  ],
};
const contextVocabulary: Record<string, Record<string, string>> = expansion.sentenceVocabulary;
export function vocabularyForSentence(sentence: string) {
  return [...new Set(sentence.match(/[a-z]+/gi) ?? [])].map((word) => ({
    word,
    meaning: contextVocabulary[sentence]?.[word.toLowerCase()] ?? sentenceVocabulary[word.toLowerCase()] ?? "词义待补充",
  }));
}
