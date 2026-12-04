import { describe, expect, it } from "vitest";
import { countQuickLogRecords, normalizeQuickLog, quickLogUserPrompt, type QuickLog } from "./quick-log";

const base: QuickLog = {
  meals: [],
  workouts: [],
  sleep: null,
  checkin: null,
  body_metrics: [],
  cycle: null,
  unparsed: "",
};

describe("normalizeQuickLog", () => {
  it("丢弃空餐、空名食物和无效训练", () => {
    const q = normalizeQuickLog({
      ...base,
      meals: [
        { meal_type: "lunch", items: [{ name: " ", amount_g: 1, kcal: 1, protein_g: 0, carbs_g: 0, fat_g: 0, confidence: 1 }] },
      ],
      workouts: [
        { category: "cardio", sport_type: "跑步", start_time: "25:00", duration_min: 0, distance_km: null, avg_hr: null, srpe: null, kcal: 0, note: "" },
      ],
    });
    expect(q.meals).toHaveLength(0);
    expect(q.workouts).toHaveLength(0);
  });

  it("评分限制在 1–5，sRPE 在 1–10，非法时间变 null", () => {
    const q = normalizeQuickLog({
      ...base,
      workouts: [
        { category: "ball", sport_type: "羽毛球", start_time: "9:00", duration_min: 90.4, distance_km: null, avg_hr: 300, srpe: 12, kcal: 400.6, note: " " },
      ],
      checkin: { energy: 0, mood: 7, stress: null, note: "" },
      sleep: { bed_time: "23:30", wake_time: "7:00", duration_min: null, quality: 4.6 },
    });
    expect(q.workouts[0]).toMatchObject({ start_time: null, duration_min: 90, avg_hr: 230, srpe: 10, kcal: 401 });
    expect(q.checkin).toMatchObject({ energy: 1, mood: 5, stress: null });
    expect(q.sleep).toMatchObject({ bed_time: "23:30", wake_time: null, quality: 5 });
  });

  it("全空的睡眠和状态视为没提到；离谱的身体数据被丢弃", () => {
    const q = normalizeQuickLog({
      ...base,
      sleep: { bed_time: null, wake_time: null, duration_min: null, quality: null },
      checkin: { energy: null, mood: null, stress: null, note: " " },
      body_metrics: [
        { type: "weight", value: 1200 },
        { type: "weight", value: 59.64 },
      ],
    });
    expect(q.sleep).toBeNull();
    expect(q.checkin).toBeNull();
    expect(q.body_metrics).toEqual([{ type: "weight", value: 59.6 }]);
  });

  it("计数", () => {
    expect(
      countQuickLogRecords({
        ...base,
        workouts: [{ category: "other", sport_type: "瑜伽", start_time: null, duration_min: 30, distance_km: null, avg_hr: null, srpe: 3, kcal: 90, note: "" }],
        cycle: { flow: "light", period_day: null, symptoms: [], note: "" },
        body_metrics: [{ type: "weight", value: 60 }],
      }),
    ).toBe(3);
  });
});

describe("quickLogUserPrompt", () => {
  it("包含档案和日期", () => {
    const p = quickLogUserPrompt("跑了 5 公里", {
      date: "2026-12-04",
      localTime: "20:15",
      sex: "female",
      age: 30,
      heightCm: 165,
      weightKg: 60,
      goal: "减脂",
    });
    expect(p).toContain("女，30 岁");
    expect(p).toContain("2026-12-04");
    expect(p).toContain("跑了 5 公里");
  });
});
