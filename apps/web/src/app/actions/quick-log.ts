"use server";

import { revalidatePath } from "next/cache";
import { sql } from "drizzle-orm";
import {
  countQuickLogRecords,
  createFoodRecognizer,
  FoodRecognitionError,
  normalizeQuickLog,
  QuickLogSchema,
  type QuickLog,
} from "@fitness/ai";
import { ageFromBirthYear, defaultMaxHr, sessionLoad } from "@fitness/core";
import { db, schema } from "@/db";
import { getLatestWeightKg, requireProfile } from "@/lib/dal";
import { localDate, localTime, shiftLocalDate, zonedToUtc } from "@/lib/dates";

const GOAL_LABEL = { lose_fat: "减脂", gain_muscle: "增肌", maintain: "保持" } as const;

export type ParseQuickLogResult = { ok: true; log: QuickLog; count: number } | { ok: false; error: string };

export async function parseQuickLog(text: string): Promise<ParseQuickLogResult> {
  const { user, profile } = await requireProfile();
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "先说点什么吧" };
  if (trimmed.length > 1000) return { ok: false, error: "内容太长了，请分几次记录" };

  try {
    const log = await createFoodRecognizer().parseQuickLog(trimmed, {
      date: localDate(user.timezone),
      localTime: localTime(user.timezone),
      sex: profile.sex,
      age: ageFromBirthYear(profile.birthYear),
      heightCm: profile.heightCm,
      weightKg: await getLatestWeightKg(user.id),
      goal: GOAL_LABEL[profile.goal],
    });
    const count = countQuickLogRecords(log);
    if (count === 0) {
      return { ok: false, error: log.unparsed ? `没能归类：${log.unparsed}` : "没有识别出可以记录的内容，换个说法试试" };
    }
    return { ok: true, log, count };
  } catch (err) {
    if (err instanceof FoodRecognitionError) return { ok: false, error: err.message };
    console.error("quick log parse failed", err);
    return { ok: false, error: "整理失败，请稍后再试" };
  }
}

export type SaveQuickLogResult = { ok: true; count: number } | { ok: false; error: string };

/** 保存用户确认（可能修改过）的拆分结果。 */
export async function saveQuickLog(input: { text: string; viaVoice: boolean; log: QuickLog }): Promise<SaveQuickLogResult> {
  const { user, profile } = await requireProfile();
  const parsed = QuickLogSchema.safeParse(input.log);
  if (!parsed.success) return { ok: false, error: "记录格式有误，请重新整理" };
  const log = normalizeQuickLog(parsed.data);
  const count = countQuickLogRecords(log);
  if (count === 0) return { ok: false, error: "没有要保存的记录" };

  const tz = user.timezone;
  const date = localDate(tz);
  const source = input.viaVoice ? ("voice_ai" as const) : ("text_ai" as const);
  const age = ageFromBirthYear(profile.birthYear);

  await db.transaction(async (tx) => {
    for (const meal of log.meals) {
      const [m] = await tx
        .insert(schema.meals)
        .values({ userId: user.id, date, mealType: meal.meal_type, source })
        .returning({ id: schema.meals.id });
      await tx.insert(schema.foodItems).values(
        meal.items.map((it) => ({
          mealId: m.id,
          name: it.name,
          amountG: it.amount_g,
          kcal: it.kcal,
          proteinG: it.protein_g,
          carbsG: it.carbs_g,
          fatG: it.fat_g,
          aiConfidence: it.confidence,
        })),
      );
    }

    if (log.workouts.length > 0) {
      await tx.insert(schema.workouts).values(
        log.workouts.map((w) => ({
          userId: user.id,
          startAt: zonedToUtc(date, w.start_time ?? "12:00", tz),
          durationMin: w.duration_min,
          category: w.category,
          sportType: w.sport_type,
          distanceKm: w.distance_km,
          avgHr: w.avg_hr,
          kcal: w.kcal,
          srpe: w.srpe,
          load: sessionLoad({
            durationMin: w.duration_min,
            srpe: w.srpe,
            avgHr: w.avg_hr,
            restHr: profile.restingHr ?? 60,
            maxHr: profile.maxHr ?? defaultMaxHr(age),
            sex: profile.sex,
          }),
          note: w.note || null,
          source,
        })),
      );
    }

    if (log.sleep) {
      const { bed_time, wake_time, duration_min, quality } = log.sleep;
      // 睡眠记在醒来的那天；入睡时间晚于起床时间说明是前一天晚上。
      const wakeAt = wake_time ? zonedToUtc(date, wake_time, tz) : null;
      const bedAt = bed_time
        ? zonedToUtc(wake_time && bed_time > wake_time ? shiftLocalDate(date, -1) : date, bed_time, tz)
        : null;
      const duration =
        bedAt && wakeAt && wakeAt > bedAt ? Math.round((wakeAt.getTime() - bedAt.getTime()) / 60_000) : duration_min;
      await tx.insert(schema.sleepLogs).values({
        userId: user.id,
        date,
        bedAt,
        wakeAt,
        durationMin: duration,
        quality,
        source,
      });
    }

    if (log.checkin) {
      const { energy, mood, stress, note } = log.checkin;
      // 同一天多次记录时合并：新值覆盖，没提到的保留原值。
      await tx
        .insert(schema.dailyCheckins)
        .values({ userId: user.id, date, energy, mood, stress, note: note || null })
        .onConflictDoUpdate({
          target: [schema.dailyCheckins.userId, schema.dailyCheckins.date],
          set: {
            energy: sql`coalesce(excluded.energy, ${schema.dailyCheckins.energy})`,
            mood: sql`coalesce(excluded.mood, ${schema.dailyCheckins.mood})`,
            stress: sql`coalesce(excluded.stress, ${schema.dailyCheckins.stress})`,
            note: sql`coalesce(excluded.note, ${schema.dailyCheckins.note})`,
          },
        });
    }

    if (log.body_metrics.length > 0) {
      const units = { weight: "kg", waist: "cm", body_fat: "%", resting_hr: "bpm" } as const;
      await tx.insert(schema.bodyMetrics).values(
        log.body_metrics.map((b) => ({
          userId: user.id,
          measuredAt: new Date(),
          type: b.type,
          value: b.value,
          unit: units[b.type],
          source,
        })),
      );
    }

    if (log.cycle) {
      const { flow, period_day, symptoms, note } = log.cycle;
      const values = { flow, reportedDay: period_day, symptoms, note: note || null, source };
      await tx
        .insert(schema.cycleLogs)
        .values({ userId: user.id, date, ...values })
        .onConflictDoUpdate({ target: [schema.cycleLogs.userId, schema.cycleLogs.date], set: values });
    }

    await tx.insert(schema.quickLogs).values({
      userId: user.id,
      date,
      text: input.text.slice(0, 1000),
      viaVoice: input.viaVoice,
      recordsCount: count,
    });
  });

  revalidatePath("/", "layout");
  return { ok: true, count };
}
