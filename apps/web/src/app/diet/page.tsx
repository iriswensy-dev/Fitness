import Link from "next/link";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui";
import { requireProfile } from "@/lib/dal";
import { localDate } from "@/lib/dates";
import { getDayFoods, MEAL_LABEL, MEAL_TYPES, parseDateParam, shiftDate, sumTotals } from "@/lib/diet";
import { FoodItemRow } from "./food-item-row";

export const metadata = { title: "饮食 · Fitness" };

export default async function DietPage({ searchParams }: PageProps<"/diet">) {
  const { user } = await requireProfile();
  const today = localDate(user.timezone);
  const date = parseDateParam((await searchParams).date, today);
  const foods = await getDayFoods(user.id, date);
  const total = sumTotals(foods);

  return (
    <AppShell title="饮食" active="/diet">
      <div className="flex items-center justify-between text-sm">
        <Link href={`/diet?date=${shiftDate(date, -1)}`} className="px-2 py-1 text-teal-700">
          ‹ 前一天
        </Link>
        <span className="font-medium">{date === today ? "今天" : date}</span>
        {date < today ? (
          <Link href={`/diet?date=${shiftDate(date, 1)}`} className="px-2 py-1 text-teal-700">
            后一天 ›
          </Link>
        ) : (
          <span className="px-2 py-1 text-stone-300">后一天 ›</span>
        )}
      </div>

      <Card>
        <p className="text-sm text-stone-500">当天合计</p>
        <p className="text-3xl font-semibold tabular-nums">
          {total.kcal}
          <span className="ml-1 text-base font-normal text-stone-500">kcal</span>
        </p>
        <p className="mt-1 text-sm text-stone-600 tabular-nums">
          蛋白质 {total.proteinG} g · 碳水 {total.carbsG} g · 脂肪 {total.fatG} g
        </p>
      </Card>

      {MEAL_TYPES.map((mealType) => {
        const items = foods.filter((f) => f.mealType === mealType);
        const sub = sumTotals(items);
        return (
          <Card key={mealType}>
            <div className="mb-2 flex items-center justify-between">
              <h2 className="font-medium">
                {MEAL_LABEL[mealType]}
                {items.length > 0 && <span className="ml-2 text-sm text-stone-500 tabular-nums">{sub.kcal} kcal</span>}
              </h2>
              <Link
                href={`/diet/add?meal=${mealType}&date=${date}`}
                className="rounded-full bg-teal-50 px-3 py-1 text-sm text-teal-700"
              >
                + 添加
              </Link>
            </div>
            {items.length === 0 ? (
              <p className="text-sm text-stone-400">还没有记录</p>
            ) : (
              <ul className="divide-y divide-stone-100">
                {items.map((it) => (
                  <FoodItemRow key={it.id} item={it} />
                ))}
              </ul>
            )}
          </Card>
        );
      })}
    </AppShell>
  );
}
