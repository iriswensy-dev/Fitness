import { ageFromBirthYear, bmrMifflinStJeor, dailyKcalTarget, proteinRangeG } from "@fitness/core";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui";
import { getLatestWeightKg, requireProfile } from "@/lib/dal";
import { localDate } from "@/lib/dates";
import { getDayIntake } from "@/lib/diet";
import Link from "next/link";

const GOAL_LABEL = { lose_fat: "减脂", gain_muscle: "增肌", maintain: "保持" } as const;

export default async function TodayPage() {
  const { user, profile } = await requireProfile();
  const weightKg = await getLatestWeightKg(user.id);
  const body = weightKg
    ? { sex: profile.sex, weightKg, heightCm: profile.heightCm, age: ageFromBirthYear(profile.birthYear) }
    : null;

  const target = body
    ? dailyKcalTarget({
        ...body,
        activityLevel: profile.activityLevel,
        goal: profile.goal,
        kcalAdjustment: profile.kcalAdjustment ?? undefined,
      })
    : null;
  const protein = weightKg ? proteinRangeG(weightKg) : null;
  const intakeTotals = await getDayIntake(user.id, localDate(user.timezone));
  const intake = intakeTotals.kcal;
  // 训练记录将在后续版本接入；目前训练消耗为 0。
  const exerciseKcal = 0;

  return (
    <AppShell title={profile.nickname ? `你好，${profile.nickname}` : "今日"} active="/">
      <Card title="今日热量">
        {target ? (
          <div>
            <p className="text-4xl font-semibold tabular-nums">
              {target + exerciseKcal - intake}
              <span className="ml-1 text-base font-normal text-stone-500">kcal 剩余</span>
            </p>
            <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
              <div>
                <dt className="text-stone-500">目标</dt>
                <dd className="font-medium tabular-nums">{target}</dd>
              </div>
              <div>
                <dt className="text-stone-500">已摄入</dt>
                <dd className="font-medium tabular-nums">{intake}</dd>
              </div>
              <div>
                <dt className="text-stone-500">训练加回</dt>
                <dd className="font-medium tabular-nums">+{exerciseKcal}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-stone-600 tabular-nums">
              蛋白质 {intakeTotals.proteinG}
              {protein ? ` / ${protein.min}` : ""} g · 碳水 {intakeTotals.carbsG} g · 脂肪 {intakeTotals.fatG} g
            </p>
            <Link href="/diet/add" className="mt-3 inline-block text-sm text-teal-700">
              + 记一餐
            </Link>
          </div>
        ) : (
          <p className="text-stone-500">请在“我的”里填写体重，以计算热量目标。</p>
        )}
      </Card>

      <Card title="身体">
        <dl className="grid grid-cols-3 gap-2 text-sm">
          <div>
            <dt className="text-stone-500">体重</dt>
            <dd className="font-medium tabular-nums">{weightKg ? `${weightKg} kg` : "—"}</dd>
          </div>
          <div>
            <dt className="text-stone-500">基础代谢</dt>
            <dd className="font-medium tabular-nums">{body ? `${Math.round(bmrMifflinStJeor(body))}` : "—"}</dd>
          </div>
          <div>
            <dt className="text-stone-500">蛋白质参考</dt>
            <dd className="font-medium tabular-nums">{protein ? `${protein.min}–${protein.max} g` : "—"}</dd>
          </div>
        </dl>
        <p className="mt-3 text-xs text-stone-500">
          目标：{GOAL_LABEL[profile.goal]}
          {profile.targetWeightKg ? ` · 目标体重 ${profile.targetWeightKg} kg` : ""}
        </p>
      </Card>

      <Card title="今日训练与状态">
        <p className="text-sm text-stone-500">训练记录、作息打卡正在开发中。</p>
      </Card>
    </AppShell>
  );
}
