import { ageFromBirthYear, bmrMifflinStJeor, dailyKcalTarget, proteinRangeG } from "@fitness/core";
import { AppShell } from "@/components/app-shell";
import { Card } from "@/components/ui";
import { getLatestWeightKg, requireProfile } from "@/lib/dal";
import { localDate } from "@/lib/dates";
import { getDayIntake } from "@/lib/diet";
import { getCycleStatus, getDayCheckin, getDaySleep, getDayWorkouts } from "@/lib/today";
import Link from "next/link";

const FLOW_LABEL = { none: "无", spotting: "点滴", light: "少", medium: "中", heavy: "多" } as const;
const SCORE = (n: number | null | undefined) => (n == null ? "—" : `${n}/5`);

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
  const today = localDate(user.timezone);
  const [intakeTotals, workouts, checkin, sleep, cycle] = await Promise.all([
    getDayIntake(user.id, today),
    getDayWorkouts(user.id, today, user.timezone),
    getDayCheckin(user.id, today),
    getDaySleep(user.id, today),
    getCycleStatus(user.id, today),
  ]);
  const intake = intakeTotals.kcal;
  // 训练消耗加回当日目标（已确认的需求）。
  const exerciseKcal = Math.round(workouts.reduce((s, w) => s + (w.kcal ?? 0), 0));
  const totalLoad = workouts.reduce((s, w) => s + (w.load ?? 0), 0);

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

      <Card title="今日训练">
        {workouts.length === 0 ? (
          <p className="text-sm text-stone-400">还没有训练记录</p>
        ) : (
          <>
            <ul className="divide-y divide-stone-100 text-sm">
              {workouts.map((w) => (
                <li key={w.id} className="flex justify-between py-1.5">
                  <span>
                    {w.sportType} · {Math.round(w.durationMin)} 分钟
                  </span>
                  <span className="text-stone-500 tabular-nums">
                    {w.kcal != null ? `${Math.round(w.kcal)} kcal` : ""}
                    {w.load != null ? ` · 负荷 ${w.load}` : ""}
                  </span>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-xs text-stone-500 tabular-nums">今日训练负荷合计 {totalLoad} AU</p>
          </>
        )}
      </Card>

      <Card title="作息与状态">
        <dl className="grid grid-cols-4 gap-2 text-sm">
          <div>
            <dt className="text-stone-500">睡眠</dt>
            <dd className="font-medium tabular-nums">
              {sleep?.durationMin ? `${Math.floor(sleep.durationMin / 60)}h${String(sleep.durationMin % 60).padStart(2, "0")}` : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-stone-500">精力</dt>
            <dd className="font-medium">{SCORE(checkin?.energy)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">情绪</dt>
            <dd className="font-medium">{SCORE(checkin?.mood)}</dd>
          </div>
          <div>
            <dt className="text-stone-500">压力</dt>
            <dd className="font-medium">{SCORE(checkin?.stress)}</dd>
          </div>
        </dl>
        {cycle && (
          <p className="mt-3 text-sm text-rose-700">
            {cycle.periodDay ? `经期第 ${cycle.periodDay} 天` : "月经记录"} · 经量 {FLOW_LABEL[cycle.flow]}
            {cycle.symptoms.length > 0 ? ` · ${cycle.symptoms.join("、")}` : ""}
          </p>
        )}
        <Link href="/log" className="mt-3 inline-block text-sm text-teal-700">
          + 一句话记录
        </Link>
      </Card>
    </AppShell>
  );
}
