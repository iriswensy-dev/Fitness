/** 用户本地日期（YYYY-MM-DD）。 */
export function localDate(timezone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(at);
}

/** 用户本地当前时间 HH:MM。 */
export function localTime(timezone: string, at: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(at);
}

/** 某时区在某一时刻相对 UTC 的偏移（分钟）。 */
function tzOffsetMinutes(timezone: string, at: Date): number {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
      .formatToParts(at)
      .map((p) => [p.type, p.value]),
  );
  const asUtc = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute, +parts.second);
  return Math.round((asUtc - at.getTime()) / 60_000);
}

/** 把用户本地的 日期 + HH:MM 转成 UTC 时刻。 */
export function zonedToUtc(date: string, time: string, timezone: string): Date {
  const [h, m] = time.split(":").map(Number);
  const guess = new Date(`${date}T00:00:00Z`);
  guess.setUTCHours(h, m);
  const offset = tzOffsetMinutes(timezone, guess);
  return new Date(guess.getTime() - offset * 60_000);
}

/** 本地日期加减天数（YYYY-MM-DD）。 */
export function shiftLocalDate(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
