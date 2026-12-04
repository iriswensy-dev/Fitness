import { z } from "zod";
import { FoodItemEstimateSchema } from "./types";

/**
 * 一句话录入的拆分结果。所有字段都必填（可为 null 或空数组），
 * 便于结构化输出稳定。时间用用户本地时间 "HH:MM"。
 */
export const QuickLogSchema = z.object({
  meals: z
    .array(
      z.object({
        meal_type: z.enum(["breakfast", "lunch", "dinner", "snack"]).describe("餐次；没说明时按用餐时间或语境判断"),
        items: z.array(FoodItemEstimateSchema),
      }),
    )
    .describe("吃喝的东西，按餐次分组"),
  workouts: z
    .array(
      z.object({
        category: z.enum(["strength", "cardio", "ball", "other"]).describe("力量 / 有氧 / 球类 / 其他"),
        sport_type: z.string().describe("具体运动，中文，例如“腿部力量训练”“跑步”“羽毛球”"),
        start_time: z.string().nullable().describe("开始时间 HH:MM，没提到为 null"),
        duration_min: z.number().describe("时长（分钟）；没说明时按常见时长估算"),
        distance_km: z.number().nullable(),
        avg_hr: z.number().nullable().describe("平均心率，只有用户明确说了才填"),
        srpe: z
          .number()
          .nullable()
          .describe("主观疲劳度 1–10（10 为极限）。根据用户描述的累、轻松、强度推断；完全无从判断为 null"),
        kcal: z.number().describe("估算消耗（千卡），结合用户体重、运动类型和时长"),
        note: z.string().describe("动作、组数等细节的简短摘要；没有留空"),
      }),
    )
    .describe("运动和训练"),
  sleep: z
    .object({
      bed_time: z.string().nullable().describe("入睡时间 HH:MM"),
      wake_time: z.string().nullable().describe("起床时间 HH:MM"),
      duration_min: z.number().nullable().describe("睡眠时长（分钟），只说了时长时填这里"),
      quality: z.number().nullable().describe("睡眠质量 1–5"),
    })
    .nullable()
    .describe("昨晚的睡眠；没提到为 null"),
  checkin: z
    .object({
      energy: z.number().nullable().describe("精力 1–5（1 很差，5 很好）"),
      mood: z.number().nullable().describe("情绪 1–5（1 很差，5 很好）"),
      stress: z.number().nullable().describe("压力 1–5（1 很小，5 很大）"),
      note: z.string().describe("关于状态的简短摘要；没有留空"),
    })
    .nullable()
    .describe("当天的精力、情绪、压力；没提到为 null"),
  body_metrics: z
    .array(
      z.object({
        type: z.enum(["weight", "waist", "body_fat", "resting_hr"]),
        value: z.number().describe("体重 kg、腰围 cm、体脂率 %、静息心率 次/分"),
      }),
    )
    .describe("身体数据；斤要换算成千克"),
  cycle: z
    .object({
      flow: z.enum(["none", "spotting", "light", "medium", "heavy"]).describe("经量；说在经期但没说量时用 medium"),
      period_day: z.number().nullable().describe("用户说的经期第几天，例如“第二天”为 2；没说为 null"),
      symptoms: z.array(z.string()).describe("症状，如“痛经”“腰酸”“胸胀”"),
      note: z.string(),
    })
    .nullable()
    .describe("月经期相关；没提到为 null"),
  unparsed: z.string().describe("无法归入以上任何类别的内容；没有留空"),
});

export type QuickLog = z.infer<typeof QuickLogSchema>;

export interface QuickLogContext {
  /** 记录所属日期 YYYY-MM-DD */
  date: string;
  /** 用户本地当前时间 HH:MM（用于判断餐次） */
  localTime: string;
  sex: "male" | "female";
  age: number;
  heightCm: number;
  weightKg: number | null;
  goal: string;
}

export interface QuickLogParser {
  readonly name: string;
  parseQuickLog(text: string, ctx: QuickLogContext): Promise<QuickLog>;
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const clampOrNull = (n: number | null, min: number, max: number) => (n == null ? null : clamp(n, min, max));
const hhmm = (s: string | null) => (s && /^([01]\d|2[0-3]):[0-5]\d$/.test(s.trim()) ? s.trim() : null);
const round1 = (n: number) => Math.round(n * 10) / 10;

/** 清洗：限制评分和数值范围、校验时间格式、丢弃空记录。 */
export function normalizeQuickLog(raw: QuickLog): QuickLog {
  const meals = raw.meals
    .map((m) => ({
      meal_type: m.meal_type,
      items: m.items
        .filter((it) => it.name.trim())
        .map((it) => ({
          ...it,
          name: it.name.trim(),
          amount_g: round1(clamp(it.amount_g, 0, 5000)),
          kcal: Math.round(clamp(it.kcal, 0, 10000)),
          protein_g: round1(clamp(it.protein_g, 0, 500)),
          carbs_g: round1(clamp(it.carbs_g, 0, 1000)),
          fat_g: round1(clamp(it.fat_g, 0, 500)),
          confidence: round1(clamp(it.confidence, 0, 1)),
        })),
    }))
    .filter((m) => m.items.length > 0);

  const workouts = raw.workouts
    .filter((w) => w.sport_type.trim() && w.duration_min > 0)
    .map((w) => ({
      ...w,
      sport_type: w.sport_type.trim(),
      start_time: hhmm(w.start_time),
      duration_min: Math.round(clamp(w.duration_min, 1, 600)),
      distance_km: clampOrNull(w.distance_km, 0, 500),
      avg_hr: clampOrNull(w.avg_hr, 30, 230),
      srpe: w.srpe == null ? null : Math.round(clamp(w.srpe, 1, 10)),
      kcal: Math.round(clamp(w.kcal, 0, 5000)),
      note: w.note.trim(),
    }));

  const score = (n: number | null) => (n == null ? null : Math.round(clamp(n, 1, 5)));
  const sleep = raw.sleep && {
    bed_time: hhmm(raw.sleep.bed_time),
    wake_time: hhmm(raw.sleep.wake_time),
    duration_min: clampOrNull(raw.sleep.duration_min, 0, 24 * 60),
    quality: score(raw.sleep.quality),
  };
  const checkin = raw.checkin && {
    energy: score(raw.checkin.energy),
    mood: score(raw.checkin.mood),
    stress: score(raw.checkin.stress),
    note: raw.checkin.note.trim(),
  };

  const ranges = { weight: [20, 400], waist: [30, 250], body_fat: [2, 70], resting_hr: [25, 150] } as const;
  const body_metrics = raw.body_metrics
    .filter((b) => b.value >= ranges[b.type][0] && b.value <= ranges[b.type][1])
    .map((b) => ({ ...b, value: round1(b.value) }));

  return {
    meals,
    workouts,
    sleep: sleep && (sleep.bed_time || sleep.wake_time || sleep.duration_min || sleep.quality) ? sleep : null,
    checkin:
      checkin && (checkin.energy || checkin.mood || checkin.stress || checkin.note) ? checkin : null,
    body_metrics,
    cycle: raw.cycle && {
      flow: raw.cycle.flow,
      period_day: raw.cycle.period_day == null ? null : Math.round(clamp(raw.cycle.period_day, 1, 15)),
      symptoms: raw.cycle.symptoms.map((s) => s.trim()).filter(Boolean),
      note: raw.cycle.note.trim(),
    },
    unparsed: raw.unparsed.trim(),
  };
}

/** 拆分出的记录条数（每餐、每次训练、睡眠、状态、每项身体数据、月经各算一条）。 */
export function countQuickLogRecords(q: QuickLog): number {
  return (
    q.meals.length + q.workouts.length + (q.sleep ? 1 : 0) + (q.checkin ? 1 : 0) + q.body_metrics.length + (q.cycle ? 1 : 0)
  );
}

export const QUICK_LOG_SYSTEM_PROMPT = `你是健康记录助手。用户会用一句话或一段口语（常来自语音转文字，可能有错别字和口头禅）描述当天的饮食、运动、睡眠、心情状态、身体数据、月经情况。把它拆成结构化记录。

- 只记录用户说了的内容，不编造没提到的类别；没提到的类别返回 null 或空数组。
- 饮食：每种食物单独一项，按中国常见做法和份量估算营养；看得出的油和酱汁计入热量。
- 运动：结合用户体重估算消耗；根据“累”“轻松”“很拼”等描述推断主观疲劳度。
- 睡眠和状态评分统一用 1–5 分。
- 身体数据：“斤”换算成千克（1 斤 = 0.5 kg）。
- 语音转写的错字按语境纠正，例如“卧推”误写成“握推”。
- 实在归不了类的内容放进 unparsed。`;

export function quickLogUserPrompt(text: string, ctx: QuickLogContext): string {
  const sex = ctx.sex === "female" ? "女" : "男";
  const weight = ctx.weightKg ? `${ctx.weightKg} kg` : "未知";
  return `用户信息：${sex}，${ctx.age} 岁，身高 ${ctx.heightCm} cm，体重 ${weight}，目标：${ctx.goal}。
记录日期：${ctx.date}，用户当地现在 ${ctx.localTime}。

用户说：${text}`;
}
