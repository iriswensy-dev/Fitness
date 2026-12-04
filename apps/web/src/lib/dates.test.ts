import { describe, expect, it } from "vitest";
import { localDate, localTime, zonedToUtc } from "./dates";

describe("dates", () => {
  it("上海时间转 UTC", () => {
    expect(zonedToUtc("2026-12-04", "08:30", "Asia/Shanghai").toISOString()).toBe("2026-12-04T00:30:00.000Z");
    expect(zonedToUtc("2026-12-04", "02:00", "Asia/Shanghai").toISOString()).toBe("2026-12-03T18:00:00.000Z");
  });
  it("纽约（冬令时）", () => {
    expect(zonedToUtc("2026-12-04", "08:30", "America/New_York").toISOString()).toBe("2026-12-04T13:30:00.000Z");
  });
  it("本地日期与时间", () => {
    const at = new Date("2026-12-03T17:00:00Z");
    expect(localDate("Asia/Shanghai", at)).toBe("2026-12-04");
    expect(localTime("Asia/Shanghai", at)).toBe("01:00");
  });
});
