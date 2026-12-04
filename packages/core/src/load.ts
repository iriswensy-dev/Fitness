/** 训练负荷与训练量评估（需求文档第 5 节）。 */

import type { Sex } from "./energy";

/** sRPE 训练负荷（AU）= 主观疲劳度 (1–10) × 时长（分钟）。 */
export function srpeLoad(srpe: number, durationMin: number): number {
  if (srpe < 0 || srpe > 10) throw new RangeError("sRPE 必须在 0–10 之间");
  return Math.round(srpe * Math.max(0, durationMin));
}

export function defaultMaxHr(age: number): number {
  return 220 - age;
}

/** Banister TRIMP，基于平均心率。 */
export function banisterTrimp(params: {
  durationMin: number;
  avgHr: number;
  restHr: number;
  maxHr: number;
  sex: Sex;
}): number {
  const { durationMin, avgHr, restHr, maxHr, sex } = params;
  if (maxHr <= restHr) throw new RangeError("最大心率必须高于静息心率");
  const hrr = Math.min(1, Math.max(0, (avgHr - restHr) / (maxHr - restHr)));
  const [a, b] = sex === "male" ? [0.64, 1.92] : [0.86, 1.67];
  return durationMin * hrr * a * Math.exp(b * hrr);
}

/**
 * TRIMP 换算到 sRPE 量级的系数。初始值待用真实数据校准：
 * 中等强度（约 sRPE 5）对应每分钟约 1 TRIMP，因此取 5。
 */
export const TRIMP_TO_AU = 5;

export interface SessionLoadInput {
  durationMin: number;
  srpe?: number | null;
  avgHr?: number | null;
  restHr?: number | null;
  maxHr?: number | null;
  sex?: Sex;
}

/** 单次训练负荷：优先 sRPE；没有则用心率估算；都没有返回 null。 */
export function sessionLoad(input: SessionLoadInput): number | null {
  if (input.srpe != null) return srpeLoad(input.srpe, input.durationMin);
  if (input.avgHr != null && input.restHr != null && input.maxHr != null && input.sex) {
    const trimp = banisterTrimp({
      durationMin: input.durationMin,
      avgHr: input.avgHr,
      restHr: input.restHr,
      maxHr: input.maxHr,
      sex: input.sex,
    });
    return Math.round(trimp * TRIMP_TO_AU);
  }
  return null;
}

export interface DatedLoad {
  /** YYYY-MM-DD（用户本地日期） */
  date: string;
  load: number;
}

function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(a + "T00:00:00Z") - Date.parse(b + "T00:00:00Z")) / 86_400_000);
}

/**
 * 急性负荷（近 7 天总和）、慢性负荷（近 28 天的周均）和负荷比。
 * 历史数据不足 28 天时 ratio 为 null。
 */
export function acuteChronic(
  loads: DatedLoad[],
  today: string,
  firstRecordDate?: string,
): { acute: number; chronic: number; ratio: number | null } {
  let acute = 0;
  let total28 = 0;
  for (const { date, load } of loads) {
    const ago = daysBetween(today, date);
    if (ago < 0 || ago >= 28) continue;
    total28 += load;
    if (ago < 7) acute += load;
  }
  const chronic = total28 / 4;
  const enoughHistory = firstRecordDate != null && daysBetween(today, firstRecordDate) >= 27;
  const ratio = enoughHistory && chronic > 0 ? acute / chronic : null;
  return { acute, chronic, ratio };
}

export type LoadRatioStatus = "low" | "normal" | "high" | "danger";

/** 负荷比参考：<0.8 偏低，0.8–1.3 正常，1.3–1.5 偏高，>1.5 加量过快。 */
export function loadRatioStatus(ratio: number): LoadRatioStatus {
  if (ratio < 0.8) return "low";
  if (ratio <= 1.3) return "normal";
  if (ratio <= 1.5) return "high";
  return "danger";
}

export interface StrengthSet {
  reps: number;
  weightKg: number;
  primaryMuscle: string;
  secondaryMuscles?: string[];
}

/** 力量训练容量 = Σ（次数 × 重量）。 */
export function strengthVolume(sets: Pick<StrengthSet, "reps" | "weightKg">[]): number {
  return sets.reduce((sum, s) => sum + s.reps * s.weightKg, 0);
}

/** 肌群组数：主要肌群每组计 1，次要肌群计 0.5。 */
export function muscleSetCounts(sets: StrengthSet[]): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const s of sets) {
    counts[s.primaryMuscle] = (counts[s.primaryMuscle] ?? 0) + 1;
    for (const m of s.secondaryMuscles ?? []) counts[m] = (counts[m] ?? 0) + 0.5;
  }
  return counts;
}

/** 每肌群每周组数参考区间。 */
export const WEEKLY_SETS_RANGE = { min: 10, max: 20 } as const;

/** Epley 估算一次最大重量。 */
export function estimatedOneRepMax(weightKg: number, reps: number): number {
  if (reps <= 0) return 0;
  if (reps === 1) return weightKg;
  return weightKg * (1 + reps / 30);
}
