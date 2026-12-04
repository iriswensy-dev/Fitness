import Link from "next/link";
import { requireProfile } from "@/lib/dal";
import { localDate } from "@/lib/dates";
import { getRecentFoods, MEAL_TYPES, parseDateParam, type MealType } from "@/lib/diet";
import { AddMeal } from "./add-meal";

export const metadata = { title: "添加饮食 · Fitness" };

/** 没指定餐次时，按当前时间猜一个。 */
function guessMeal(timezone: string): MealType {
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: timezone, hour: "numeric", hourCycle: "h23" }).format(new Date()));
  if (hour < 10) return "breakfast";
  if (hour < 15) return "lunch";
  if (hour < 21) return "dinner";
  return "snack";
}

export default async function AddMealPage({ searchParams }: PageProps<"/diet/add">) {
  const { user } = await requireProfile();
  const sp = await searchParams;
  const date = parseDateParam(sp.date, localDate(user.timezone));
  const meal = MEAL_TYPES.includes(sp.meal as MealType) ? (sp.meal as MealType) : guessMeal(user.timezone);
  const recent = await getRecentFoods(user.id);

  return (
    <main className="mx-auto min-h-screen max-w-md px-4 pb-10 pt-6">
      <div className="mb-4 flex items-center gap-3">
        <Link href={`/diet?date=${date}`} className="text-teal-700" aria-label="返回">
          ‹ 返回
        </Link>
        <h1 className="text-xl font-semibold">添加饮食</h1>
      </div>
      <AddMeal date={date} initialMeal={meal} recent={recent} />
    </main>
  );
}
