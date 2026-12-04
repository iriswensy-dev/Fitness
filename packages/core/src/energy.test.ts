import { describe, expect, it } from "vitest";
import {
  bmrMifflinStJeor,
  dailyKcalTarget,
  dailyKcalTargetWithExercise,
  movingAverage,
  proteinRangeG,
  weeklyWeightChangePct,
} from "./energy";

describe("bmrMifflinStJeor", () => {
  it("男性：70kg 175cm 30 岁 = 1648.75", () => {
    expect(bmrMifflinStJeor({ sex: "male", weightKg: 70, heightCm: 175, age: 30 })).toBeCloseTo(1648.75);
  });
  it("女性：60kg 165cm 30 岁 = 1320.25", () => {
    expect(bmrMifflinStJeor({ sex: "female", weightKg: 60, heightCm: 165, age: 30 })).toBeCloseTo(1320.25);
  });
});

describe("dailyKcalTarget", () => {
  const base = { sex: "female" as const, weightKg: 60, heightCm: 165, age: 30 };
  it("减脂默认缺口 500，四舍五入到 10", () => {
    // 1320.25 × 1.375 = 1815.3 − 500 = 1315.3 → 1320
    expect(dailyKcalTarget({ ...base, activityLevel: "light", goal: "lose_fat" })).toBe(1320);
  });
  it("不低于最低热量下限", () => {
    expect(dailyKcalTarget({ ...base, activityLevel: "sedentary", goal: "lose_fat", kcalAdjustment: -1000 })).toBe(1200);
  });
  it("训练消耗加回目标", () => {
    expect(dailyKcalTargetWithExercise(1500, 300)).toBe(1800);
    expect(dailyKcalTargetWithExercise(1500, -10)).toBe(1500);
  });
});

describe("其他饮食指标", () => {
  it("蛋白质区间", () => expect(proteinRangeG(60)).toEqual({ min: 96, max: 132 }));
  it("周体重变化率", () => expect(weeklyWeightChangePct(70, 69.65)).toBeCloseTo(-0.5));
  it("移动平均", () => expect(movingAverage([1, 2, 3, 4], 2)).toEqual([1, 1.5, 2.5, 3.5]));
});
