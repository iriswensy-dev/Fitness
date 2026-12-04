import { describe, expect, it } from "vitest";
import {
  acuteChronic,
  banisterTrimp,
  estimatedOneRepMax,
  loadRatioStatus,
  muscleSetCounts,
  sessionLoad,
  srpeLoad,
  strengthVolume,
} from "./load";

describe("训练负荷", () => {
  it("sRPE 负荷 = 强度 × 时长", () => expect(srpeLoad(7, 60)).toBe(420));
  it("sRPE 超出范围报错", () => expect(() => srpeLoad(11, 10)).toThrow());
  it("TRIMP 随心率升高", () => {
    const p = { durationMin: 30, restHr: 60, maxHr: 190, sex: "male" as const };
    expect(banisterTrimp({ ...p, avgHr: 160 })).toBeGreaterThan(banisterTrimp({ ...p, avgHr: 120 }));
  });
  it("优先用 sRPE，否则心率，否则 null", () => {
    expect(sessionLoad({ durationMin: 60, srpe: 5, avgHr: 150 })).toBe(300);
    expect(sessionLoad({ durationMin: 60, avgHr: 150, restHr: 60, maxHr: 190, sex: "male" })).toBeGreaterThan(0);
    expect(sessionLoad({ durationMin: 60 })).toBeNull();
  });
});

describe("急性 / 慢性负荷", () => {
  const today = "2026-12-28";
  const loads = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(Date.UTC(2026, 11, 28 - i));
    return { date: d.toISOString().slice(0, 10), load: 100 };
  });
  it("稳定训练时负荷比为 1", () => {
    const r = acuteChronic(loads, today, "2026-12-01");
    expect(r.acute).toBe(700);
    expect(r.chronic).toBe(700);
    expect(r.ratio).toBe(1);
  });
  it("历史不足 4 周时不给负荷比", () => {
    expect(acuteChronic(loads, today, "2026-12-20").ratio).toBeNull();
  });
  it("负荷比分级", () => {
    expect(loadRatioStatus(0.5)).toBe("low");
    expect(loadRatioStatus(1)).toBe("normal");
    expect(loadRatioStatus(1.4)).toBe("high");
    expect(loadRatioStatus(1.6)).toBe("danger");
  });
});

describe("力量训练", () => {
  it("容量", () => expect(strengthVolume([{ reps: 10, weightKg: 50 }, { reps: 8, weightKg: 60 }])).toBe(980));
  it("肌群组数：次要肌群计 0.5", () => {
    expect(
      muscleSetCounts([
        { reps: 8, weightKg: 60, primaryMuscle: "chest", secondaryMuscles: ["triceps"] },
        { reps: 8, weightKg: 60, primaryMuscle: "chest", secondaryMuscles: ["triceps"] },
      ]),
    ).toEqual({ chest: 2, triceps: 1 });
  });
  it("Epley 1RM", () => {
    expect(estimatedOneRepMax(100, 1)).toBe(100);
    expect(estimatedOneRepMax(100, 10)).toBeCloseTo(133.33, 1);
  });
});
