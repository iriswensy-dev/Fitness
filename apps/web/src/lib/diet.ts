import "server-only";
import { and, asc, desc, eq, gte, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export const MEAL_TYPES = ["breakfast", "lunch", "dinner", "snack"] as const;
export type MealType = (typeof MEAL_TYPES)[number];
export const MEAL_LABEL: Record<MealType, string> = {
  breakfast: "早餐",
  lunch: "午餐",
  dinner: "晚餐",
  snack: "加餐",
};

export type FoodRow = {
  id: string;
  mealId: string;
  mealType: MealType;
  name: string;
  amountG: number | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  source: string;
};

export type Totals = { kcal: number; proteinG: number; carbsG: number; fatG: number };

export async function getDayFoods(userId: string, date: string): Promise<FoodRow[]> {
  return db
    .select({
      id: schema.foodItems.id,
      mealId: schema.meals.id,
      mealType: schema.meals.mealType,
      name: schema.foodItems.name,
      amountG: schema.foodItems.amountG,
      kcal: schema.foodItems.kcal,
      proteinG: schema.foodItems.proteinG,
      carbsG: schema.foodItems.carbsG,
      fatG: schema.foodItems.fatG,
      source: schema.meals.source,
    })
    .from(schema.foodItems)
    .innerJoin(schema.meals, eq(schema.foodItems.mealId, schema.meals.id))
    .where(and(eq(schema.meals.userId, userId), eq(schema.meals.date, date)))
    .orderBy(asc(schema.meals.createdAt), asc(schema.foodItems.name));
}

export function sumTotals(rows: Pick<FoodRow, "kcal" | "proteinG" | "carbsG" | "fatG">[]): Totals {
  const t = rows.reduce(
    (acc, r) => ({
      kcal: acc.kcal + r.kcal,
      proteinG: acc.proteinG + r.proteinG,
      carbsG: acc.carbsG + r.carbsG,
      fatG: acc.fatG + r.fatG,
    }),
    { kcal: 0, proteinG: 0, carbsG: 0, fatG: 0 },
  );
  return {
    kcal: Math.round(t.kcal),
    proteinG: Math.round(t.proteinG),
    carbsG: Math.round(t.carbsG),
    fatG: Math.round(t.fatG),
  };
}

export type RecentFood = {
  name: string;
  amountG: number | null;
  kcal: number;
  proteinG: number;
  carbsG: number;
  fatG: number;
  times: number;
};

/** 近 30 天最常吃的食物（按名称合并，取最近一次的份量和营养）。 */
export async function getRecentFoods(userId: string, limit = 12): Promise<RecentFood[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  const rows = await db
    .select({
      name: schema.foodItems.name,
      amountG: schema.foodItems.amountG,
      kcal: schema.foodItems.kcal,
      proteinG: schema.foodItems.proteinG,
      carbsG: schema.foodItems.carbsG,
      fatG: schema.foodItems.fatG,
      createdAt: schema.meals.createdAt,
    })
    .from(schema.foodItems)
    .innerJoin(schema.meals, eq(schema.foodItems.mealId, schema.meals.id))
    .where(and(eq(schema.meals.userId, userId), gte(schema.meals.date, since)))
    .orderBy(desc(schema.meals.createdAt))
    .limit(500);

  const byName = new Map<string, RecentFood>();
  for (const r of rows) {
    const existing = byName.get(r.name);
    if (existing) existing.times += 1;
    else byName.set(r.name, { ...r, times: 1 });
  }
  return [...byName.values()].sort((a, b) => b.times - a.times).slice(0, limit);
}

/** 当天摄入合计（今日页用）。 */
export async function getDayIntake(userId: string, date: string): Promise<Totals> {
  const [row] = await db
    .select({
      kcal: sql<number>`coalesce(sum(${schema.foodItems.kcal}), 0)`,
      proteinG: sql<number>`coalesce(sum(${schema.foodItems.proteinG}), 0)`,
      carbsG: sql<number>`coalesce(sum(${schema.foodItems.carbsG}), 0)`,
      fatG: sql<number>`coalesce(sum(${schema.foodItems.fatG}), 0)`,
    })
    .from(schema.foodItems)
    .innerJoin(schema.meals, eq(schema.foodItems.mealId, schema.meals.id))
    .where(and(eq(schema.meals.userId, userId), eq(schema.meals.date, date)));
  return sumTotals([
    {
      kcal: Number(row.kcal),
      proteinG: Number(row.proteinG),
      carbsG: Number(row.carbsG),
      fatG: Number(row.fatG),
    },
  ]);
}

/** 校验 YYYY-MM-DD，非法时返回 fallback。 */
export function parseDateParam(value: string | string[] | undefined, fallback: string): string {
  if (typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value))) {
    return value;
  }
  return fallback;
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(date + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
