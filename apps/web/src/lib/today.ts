import "server-only";
import { and, asc, desc, eq, gte, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import { shiftLocalDate, zonedToUtc } from "./dates";

/** 用户本地某一天内开始的训练。 */
export async function getDayWorkouts(userId: string, date: string, timezone: string) {
  const from = zonedToUtc(date, "00:00", timezone);
  const to = zonedToUtc(shiftLocalDate(date, 1), "00:00", timezone);
  return db
    .select({
      id: schema.workouts.id,
      sportType: schema.workouts.sportType,
      category: schema.workouts.category,
      durationMin: schema.workouts.durationMin,
      kcal: schema.workouts.kcal,
      load: schema.workouts.load,
      srpe: schema.workouts.srpe,
    })
    .from(schema.workouts)
    .where(and(eq(schema.workouts.userId, userId), gte(schema.workouts.startAt, from), lt(schema.workouts.startAt, to)))
    .orderBy(asc(schema.workouts.startAt));
}

export async function getDayCheckin(userId: string, date: string) {
  const [row] = await db
    .select()
    .from(schema.dailyCheckins)
    .where(and(eq(schema.dailyCheckins.userId, userId), eq(schema.dailyCheckins.date, date)));
  return row ?? null;
}

export async function getDaySleep(userId: string, date: string) {
  const [row] = await db
    .select()
    .from(schema.sleepLogs)
    .where(and(eq(schema.sleepLogs.userId, userId), eq(schema.sleepLogs.date, date)))
    .orderBy(desc(schema.sleepLogs.id))
    .limit(1);
  return row ?? null;
}

const PERIOD_FLOWS = new Set(["light", "medium", "heavy"]);

/** 当天月经记录，以及这是本次经期的第几天（向前数连续的经期日）。 */
export async function getCycleStatus(userId: string, date: string) {
  const rows = await db
    .select({
      date: schema.cycleLogs.date,
      flow: schema.cycleLogs.flow,
      reportedDay: schema.cycleLogs.reportedDay,
      symptoms: schema.cycleLogs.symptoms,
    })
    .from(schema.cycleLogs)
    .where(and(eq(schema.cycleLogs.userId, userId), gte(schema.cycleLogs.date, shiftLocalDate(date, -14))))
    .orderBy(desc(schema.cycleLogs.date));
  const today = rows.find((r) => r.date === date);
  if (!today) return null;
  // 从当天往前数连续的经期日；最早那天若记了“第 N 天”，以它为起点。
  let periodDay: number | null = null;
  if (PERIOD_FLOWS.has(today.flow)) {
    const byDate = new Map(rows.filter((r) => PERIOD_FLOWS.has(r.flow)).map((r) => [r.date, r]));
    let streak = 0;
    let d = date;
    let earliest = today;
    while (byDate.has(d)) {
      earliest = byDate.get(d)!;
      streak += 1;
      d = shiftLocalDate(d, -1);
    }
    periodDay = (earliest.reportedDay ?? 1) + streak - 1;
  } else if (today.reportedDay) {
    periodDay = today.reportedDay;
  }
  return { flow: today.flow, symptoms: today.symptoms, periodDay };
}
