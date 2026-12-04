"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db, schema } from "@/db";
import { getLatestWeightKg, requireUser } from "@/lib/dal";

export type ProfileState = { error?: string; ok?: boolean } | undefined;

const thisYear = new Date().getFullYear();
const optionalInt = (min: number, max: number) =>
  z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.coerce.number().int().min(min).max(max).optional(),
  );

const profileSchema = z.object({
  nickname: z.string().trim().max(30).optional(),
  sex: z.enum(["male", "female"], { message: "请选择性别" }),
  birthYear: z.coerce.number().int().min(thisYear - 100, "请填写正确的出生年份").max(thisYear - 12, "需年满 12 岁"),
  heightCm: z.coerce.number().min(100, "身高需在 100–250 cm").max(250, "身高需在 100–250 cm"),
  weightKg: z.coerce.number().min(30, "体重需在 30–300 kg").max(300, "体重需在 30–300 kg"),
  activityLevel: z.enum(["sedentary", "light", "moderate", "active", "very_active"], {
    message: "请选择日常活动水平",
  }),
  goal: z.enum(["lose_fat", "gain_muscle", "maintain"], { message: "请选择目标" }),
  targetWeightKg: z.preprocess(
    (v) => (v === "" || v == null ? undefined : v),
    z.coerce.number().min(30).max(300).optional(),
  ),
  kcalAdjustment: optionalInt(-1000, 1000),
});

export async function saveProfile(_prev: ProfileState, formData: FormData): Promise<ProfileState> {
  const user = await requireUser();
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { weightKg, ...p } = parsed.data;

  const values = {
    nickname: p.nickname || null,
    sex: p.sex,
    birthYear: p.birthYear,
    heightCm: p.heightCm,
    activityLevel: p.activityLevel,
    goal: p.goal,
    targetWeightKg: p.targetWeightKg ?? null,
    kcalAdjustment: p.kcalAdjustment ?? null,
    updatedAt: new Date(),
  };

  const latestWeight = await getLatestWeightKg(user.id);

  await db.transaction(async (tx) => {
    await tx
      .insert(schema.profiles)
      .values({ userId: user.id, ...values })
      .onConflictDoUpdate({ target: schema.profiles.userId, set: values });
    // 档案里的体重记为一条身体数据（作为体重趋势的起点）；没变化则不重复记录。
    if (latestWeight !== weightKg) {
      await tx.insert(schema.bodyMetrics).values({
        userId: user.id,
        measuredAt: new Date(),
        type: "weight",
        value: weightKg,
        unit: "kg",
      });
    }
  });

  revalidatePath("/", "layout");
  if (formData.get("from") === "onboarding") redirect("/");
  return { ok: true };
}
