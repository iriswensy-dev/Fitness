/** 能量与饮食相关计算（需求文档第 5 节）。 */

export type Sex = "male" | "female";
export type ActivityLevel = "sedentary" | "light" | "moderate" | "active" | "very_active";
export type Goal = "lose_fat" | "gain_muscle" | "maintain";

/** 活动系数：基础代谢 × 系数 = 日常总消耗（不含专门记录的训练）。 */
export const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  very_active: 1.9,
};

/** 默认热量调整（kcal/天）：减脂 -500，增肌 +250，保持 0。 */
export const GOAL_KCAL_ADJUSTMENT: Record<Goal, number> = {
  lose_fat: -500,
  gain_muscle: 250,
  maintain: 0,
};

/** 最低每日热量下限，避免目标过低。 */
export const MIN_DAILY_KCAL: Record<Sex, number> = { male: 1500, female: 1200 };

export interface BodyProfile {
  sex: Sex;
  weightKg: number;
  heightCm: number;
  age: number;
}

/** Mifflin-St Jeor 基础代谢（kcal/天）。 */
export function bmrMifflinStJeor({ sex, weightKg, heightCm, age }: BodyProfile): number {
  const base = 10 * weightKg + 6.25 * heightCm - 5 * age;
  return sex === "male" ? base + 5 : base - 161;
}

export function ageFromBirthYear(birthYear: number, today: Date = new Date()): number {
  return today.getFullYear() - birthYear;
}

export interface DailyTargetInput extends BodyProfile {
  activityLevel: ActivityLevel;
  goal: Goal;
  /** 覆盖默认的热量调整值（kcal/天），例如自定义缺口 -300。 */
  kcalAdjustment?: number;
}

/** 每日基础热量目标（不含训练消耗），四舍五入到 10 kcal。 */
export function dailyKcalTarget(input: DailyTargetInput): number {
  const tdee = bmrMifflinStJeor(input) * ACTIVITY_FACTORS[input.activityLevel];
  const adjustment = input.kcalAdjustment ?? GOAL_KCAL_ADJUSTMENT[input.goal];
  const target = Math.max(tdee + adjustment, MIN_DAILY_KCAL[input.sex]);
  return Math.round(target / 10) * 10;
}

/** 当日目标 = 基础目标 + 训练消耗（已确认：运动消耗加回）。 */
export function dailyKcalTargetWithExercise(baseTarget: number, exerciseKcal: number): number {
  return baseTarget + Math.max(0, exerciseKcal);
}

/** 热量缺口 = 目标 − 摄入（正数表示还有余量）。 */
export function kcalBalance(target: number, intake: number): number {
  return target - intake;
}

/** 蛋白质参考区间：每公斤体重 1.6–2.2 g。 */
export function proteinRangeG(weightKg: number): { min: number; max: number } {
  return { min: Math.round(weightKg * 1.6), max: Math.round(weightKg * 2.2) };
}

/**
 * 每周体重变化率（占体重百分比），用前后两个 7 日均值计算。
 * 负数表示下降。减脂参考区间 -1% 到 -0.5%。
 */
export function weeklyWeightChangePct(prev7dAvgKg: number, curr7dAvgKg: number): number {
  return ((curr7dAvgKg - prev7dAvgKg) / prev7dAvgKg) * 100;
}

/** 简单移动平均（窗口内不足时用已有数据）。 */
export function movingAverage(values: number[], window = 7): number[] {
  return values.map((_, i) => {
    const slice = values.slice(Math.max(0, i - window + 1), i + 1);
    return slice.reduce((a, b) => a + b, 0) / slice.length;
  });
}
