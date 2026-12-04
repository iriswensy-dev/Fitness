/** 数据访问层：所有"当前用户"读取都经过这里。 */
import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { and, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { readSessionUserId } from "./session";

export const getCurrentUser = cache(async () => {
  const userId = await readSessionUserId();
  if (!userId) return null;
  const [user] = await db
    .select({ id: schema.users.id, email: schema.users.email, timezone: schema.users.timezone })
    .from(schema.users)
    .where(eq(schema.users.id, userId));
  return user ?? null;
});

/** 必须登录，否则跳转登录页。 */
export async function requireUser() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return user;
}

export const getProfile = cache(async (userId: string) => {
  const [profile] = await db.select().from(schema.profiles).where(eq(schema.profiles.userId, userId));
  return profile ?? null;
});

/** 必须登录且已填写档案，否则跳转到对应页面。 */
export async function requireProfile() {
  const user = await requireUser();
  const profile = await getProfile(user.id);
  if (!profile) redirect("/onboarding");
  return { user, profile };
}

export async function getLatestWeightKg(userId: string): Promise<number | null> {
  const [row] = await db
    .select({ value: schema.bodyMetrics.value })
    .from(schema.bodyMetrics)
    .where(and(eq(schema.bodyMetrics.userId, userId), eq(schema.bodyMetrics.type, "weight")))
    .orderBy(desc(schema.bodyMetrics.measuredAt))
    .limit(1);
  return row?.value ?? null;
}
