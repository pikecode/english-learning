import { listeningNotices } from "./listening";

export interface InspectorField {
  id: string;
  taskId: string;
  label: string;
  posterValue: string;
  posterZh: string;
  hasDefect: boolean;
  correctValue: string;
  correctChoices: string[];
  evidenceEn: string;
  passFailStory: string;
  falseObjectStory: string;
  fixSuccessStory: string;
}

export interface InspectorCase {
  id: string;
  code: string;
  noticeId: string;
  title: string;
  brief: string;
  audio: string;
  transcriptEn: string;
  transcriptZh: string;
  fields: InspectorField[];
}

function noticeById(id: string) {
  const found = listeningNotices.find((n) => n.id === id);
  if (!found) throw new Error(`Missing listening notice: ${id}`);
  return found;
}

export const inspectorCases: readonly InspectorCase[] = [
  (() => {
    const n = noticeById("art-club-change");
    return {
      id: "case-art-club",
      code: "CASE 01",
      noticeId: n.id,
      title: "美术社团改期风波",
      brief: "旧海报已经贴出去了，但刚刚校园广播发了紧急变更！听广播核对下面 3 栏，找出出错的项目拍桌更正。",
      audio: `/audio/listening-notices/${n.id}.m4a`,
      transcriptEn: n.sentence,
      transcriptZh: n.translation,
      fields: [
        {
          id: "art-time",
          taskId: "listen-art-time",
          label: "活动开始时间",
          posterValue: "4:00 p.m.",
          posterZh: "下午 4:00",
          hasDefect: true,
          correctValue: "4:30 p.m.",
          correctChoices: ["4:30 p.m.", "3:30 p.m.", "4:15 p.m."],
          evidenceEn: "Today's meeting will start at four thirty, not four o'clock.",
          passFailStory: "糟糕！同学们 4:00 跑到教室干等了半小时——广播明确说了 not four o'clock，已改到 4:30！",
          falseObjectStory: "",
          fixSuccessStory: "抓得准！not four o'clock 否定旧时间，正确时间是 4:30 p.m.。",
        },
        {
          id: "art-place",
          taskId: "listen-art-place",
          label: "集合地点",
          posterValue: "School Hall",
          posterZh: "学校大厅",
          hasDefect: true,
          correctValue: "Art Room",
          correctChoices: ["Art Room", "Music Room", "Library"],
          evidenceEn: "We will meet in the art room because the hall is busy.",
          passFailStory: "大厅正在被占用！大家冲进大厅撞上了排练队伍——广播说改在 Art Room（美术教室）。",
          falseObjectStory: "",
          fixSuccessStory: "一眼识破！因为 hall is busy，所以改在 Art Room。",
        },
        {
          id: "art-item",
          taskId: "listen-art-item",
          label: "自带物品",
          posterValue: "Bring paint",
          posterZh: "带颜料",
          hasDefect: true,
          correctValue: "Bring paper",
          correctChoices: ["Bring paper", "Bring brushes", "Bring glue"],
          evidenceEn: "Please bring some paper. You do not need to bring paint.",
          passFailStory: "大家拎了一书包颜料却没带纸！广播特别强调 do not need to bring paint，要带的是 paper。",
          falseObjectStory: "",
          fixSuccessStory: "细节满分！抓住 do not need 陷阱，需要带的是 paper。",
        },
      ],
    };
  })(),
  (() => {
    const n = noticeById("park-volunteers");
    return {
      id: "case-park-volunteers",
      code: "CASE 02",
      noticeId: n.id,
      title: "公园志愿集合乌龙",
      brief: "周六清理公园的集合单出了差错！注意听清时间、门号和自带工具，别让志愿者走错门。",
      audio: `/audio/listening-notices/${n.id}.m4a`,
      transcriptEn: n.sentence,
      transcriptZh: n.translation,
      fields: [
        {
          id: "park-time",
          taskId: "listen-volunteer-time",
          label: "集合时间",
          posterValue: "9:30 a.m.",
          posterZh: "上午 9:30",
          hasDefect: true,
          correctValue: "9:20 a.m.",
          correctChoices: ["9:20 a.m.", "9:10 a.m.", "9:40 a.m."],
          evidenceEn: "Please meet at the north gate at nine twenty in the morning, not nine thirty.",
          passFailStory: "迟到 10 分钟啦！广播说了 nine twenty, not nine thirty，队伍 9:20 就出发了。",
          falseObjectStory: "",
          fixSuccessStory: "时间抓稳！排除 not nine thirty，准确改回 9:20 a.m.。",
        },
        {
          id: "park-place",
          taskId: "listen-volunteer-place",
          label: "集合大门",
          posterValue: "North Gate",
          posterZh: "公园北门",
          hasDefect: false,
          correctValue: "North Gate",
          correctChoices: ["North Gate", "South Gate", "East Gate"],
          evidenceEn: "Please meet at the north gate at nine twenty in the morning.",
          passFailStory: "",
          falseObjectStory: "慢着！广播里确实说了 meet at the north gate，这一栏本来就是对的，直接盖章放行就行！",
          fixSuccessStory: "冷静准确！确认 North Gate 与广播完全一致，盖章放行。",
        },
        {
          id: "park-item",
          taskId: "listen-volunteer-item",
          label: "自带装备",
          posterValue: "Bring plastic bags",
          posterZh: "自带垃圾袋",
          hasDefect: true,
          correctValue: "Bring gloves",
          correctChoices: ["Bring gloves", "Bring a hat", "Bring water"],
          evidenceEn: "Wear comfortable shoes and bring a pair of gloves. We will give you bags, so you do not need to bring any.",
          passFailStory: "袋子现场会发！大家没带手套只能徒手捡树叶——广播说了 bring a pair of gloves，不需要带 bags。",
          falseObjectStory: "",
          fixSuccessStory: "核对漂亮！袋子由主办方提供，真正要自带的是 gloves。",
        },
      ],
    };
  })(),
  (() => {
    const n = noticeById("lost-wallet-office");
    return {
      id: "case-lost-wallet",
      code: "CASE 03",
      noticeId: n.id,
      title: "蓝色钱包认领谜案",
      brief: "有人捡到了蓝色钱包，公告板上写了认领信息，但里面混着“发现地点”和“现在存放点”的陷阱！",
      audio: `/audio/listening-notices/${n.id}.m4a`,
      transcriptEn: n.sentence,
      transcriptZh: n.translation,
      fields: [
        {
          id: "wallet-place",
          taskId: "listen-wallet-place",
          label: "当前领取地点",
          posterValue: "School Hall",
          posterZh: "学校大厅",
          hasDefect: true,
          correctValue: "School Office",
          correctChoices: ["School Office", "School Library", "Playground"],
          evidenceEn: "A blue wallet was found in the school hall, not in the library. It is now in the school office.",
          passFailStory: "大厅只是最初捡到的地方！失主跑去大厅啥也没找到——广播说 It is now in the school office。",
          falseObjectStory: "",
          fixSuccessStory: "火眼金睛！区分“发现地点”和“当前存放点”，正确是 School Office。",
        },
        {
          id: "wallet-time",
          taskId: "listen-wallet-time",
          label: "领取截止时间",
          posterValue: "Before 3:45 p.m.",
          posterZh: "下午 3:45 前",
          hasDefect: false,
          correctValue: "Before 3:45 p.m.",
          correctChoices: ["Before 3:45 p.m.", "Before 3:15 p.m.", "Before 4:45 p.m."],
          evidenceEn: "please come before three forty-five this afternoon.",
          passFailStory: "",
          falseObjectStory: "等等！广播原话就是 before three forty-five（3:45 前），这栏没毛病，直接放行！",
          fixSuccessStory: "判断精准！three forty-five 就是 3:45，直接盖章放行。",
        },
        {
          id: "wallet-item",
          taskId: "listen-wallet-item",
          label: "核验凭证",
          posterValue: "Bring money",
          posterZh: "带现金",
          hasDefect: true,
          correctValue: "Bring student card",
          correctChoices: ["Bring student card", "Bring a photo", "Bring a key"],
          evidenceEn: "Bring your student card so that a teacher can check your name. You do not need to bring money.",
          passFailStory: "领自己的钱包不用交钱！广播明确说 do not need to bring money，要带 student card 核对姓名。",
          falseObjectStory: "",
          fixSuccessStory: "干得漂亮！识破 money 陷阱，确认需要携带 student card。",
        },
      ],
    };
  })(),
  (() => {
    const n = noticeById("library-visit");
    return {
      id: "case-library-visit",
      code: "CASE 04",
      noticeId: n.id,
      title: "镇图书馆出行核查",
      brief: "周五全班去镇图书馆，仔细听清时间、集合点与必备物品——真假混杂，别冤枉正确信息！",
      audio: `/audio/listening-notices/${n.id}.m4a`,
      transcriptEn: n.sentence,
      transcriptZh: n.translation,
      fields: [
        {
          id: "lib-time",
          taskId: "listen-library-time",
          label: "集合时间",
          posterValue: "8:50 a.m.",
          posterZh: "上午 8:50",
          hasDefect: true,
          correctValue: "8:15 a.m.",
          correctChoices: ["8:15 a.m.", "8:05 a.m.", "8:45 a.m."],
          evidenceEn: "We will meet at the school gate at eight fifteen in the morning.",
          passFailStory: "fifteen 和 fifty 听混啦！8:50 到校门大巴早就开走了，广播说的是 eight fifteen（8:15）。",
          falseObjectStory: "",
          fixSuccessStory: "听得真清！轻松分辨 fifteen（15）和 fifty（50），改回 8:15 a.m.。",
        },
        {
          id: "lib-place",
          taskId: "listen-library-place",
          label: "集合地点",
          posterValue: "School Gate",
          posterZh: "学校大门",
          hasDefect: false,
          correctValue: "School Gate",
          correctChoices: ["School Gate", "Town Square", "Bus Stop"],
          evidenceEn: "We will meet at the school gate at eight fifteen in the morning.",
          passFailStory: "",
          falseObjectStory: "慢着！广播明确说了 meet at the school gate，这栏本身完全正确！",
          fixSuccessStory: "核对无误！School Gate 盖章放行。",
        },
        {
          id: "lib-item",
          taskId: "listen-library-item",
          label: "携带物品",
          posterValue: "Bring a storybook",
          posterZh: "带故事书",
          hasDefect: true,
          correctValue: "Bring a notebook",
          correctChoices: ["Bring a notebook", "Bring a dictionary", "Bring a camera"],
          evidenceEn: "Please bring a notebook.",
          passFailStory: "图书馆本来就全是书呀！广播让带的是记笔记用的 notebook，不是 storybook。",
          falseObjectStory: "",
          fixSuccessStory: "秒懂细节！更正为 Bring a notebook。",
        },
      ],
    };
  })(),
];
