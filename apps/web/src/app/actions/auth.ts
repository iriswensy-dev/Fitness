"use server";

import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { hashPassword, verifyPassword } from "@/lib/password";
import { createSession, deleteSession } from "@/lib/session";

export type AuthState = { error?: string; email?: string; consent?: boolean } | undefined;

const credentialsSchema = z.object({
  email: z.string().trim().toLowerCase().email("请输入有效的邮箱"),
  password: z.string().min(8, "密码至少 8 位").max(128, "密码过长"),
});

export async function register(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  const consent = formData.get("consent") === "on";
  if (!parsed.success) return { error: parsed.error.issues[0].message, email, consent };
  if (!consent) return { error: "请先阅读并同意健康数据的收集与使用说明", email };

  const existing = await db
    .select({ id: schema.users.id })
    .from(schema.users)
    .where(eq(schema.users.email, parsed.data.email));
  if (existing.length > 0) return { error: "该邮箱已注册，请直接登录", email, consent };

  const [user] = await db
    .insert(schema.users)
    .values({ email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) })
    .returning({ id: schema.users.id });

  await createSession(user.id);
  redirect("/onboarding");
}

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const parsed = credentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });
  const email = String(formData.get("email") ?? "");
  if (!parsed.success) return { error: "邮箱或密码错误", email };

  const [user] = await db
    .select({ id: schema.users.id, passwordHash: schema.users.passwordHash })
    .from(schema.users)
    .where(eq(schema.users.email, parsed.data.email));
  if (!user || !(await verifyPassword(parsed.data.password, user.passwordHash))) {
    return { error: "邮箱或密码错误", email };
  }

  await createSession(user.id);
  redirect("/");
}

export async function logout() {
  await deleteSession();
  redirect("/login");
}
