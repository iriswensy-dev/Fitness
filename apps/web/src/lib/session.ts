import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

const COOKIE_NAME = "fitness_session";
const MAX_AGE_SEC = 30 * 24 * 60 * 60; // 30 天

/**
 * 优先用 SESSION_SECRET；没设置时从 DATABASE_URL（同样是机密）派生一个，
 * 免得部署时多配一个变量。更换数据库连接串会让所有人重新登录。
 */
function key() {
  const secret = process.env.SESSION_SECRET;
  if (secret) {
    if (secret.length < 32) throw new Error("SESSION_SECRET 少于 32 个字符");
    return new TextEncoder().encode(secret);
  }
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) throw new Error("SESSION_SECRET 和 DATABASE_URL 都未设置");
  return createHash("sha256").update(`fitness-session:${dbUrl}`).digest();
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE_SEC}s`)
    .sign(key());
  (await cookies()).set(COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SEC,
  });
}

export async function readSessionUserId(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE_NAME)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function deleteSession() {
  (await cookies()).delete(COOKIE_NAME);
}
