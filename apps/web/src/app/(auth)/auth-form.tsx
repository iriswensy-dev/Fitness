"use client";

import Link from "next/link";
import { useActionState } from "react";
import { login, register, type AuthState } from "@/app/actions/auth";
import { Button, ErrorText, Field, Input } from "@/components/ui";

export function AuthForm({ mode }: { mode: "login" | "register" }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(
    mode === "login" ? login : register,
    undefined,
  );
  const isRegister = mode === "register";

  return (
    <form action={action} className="space-y-4">
      <Field label="邮箱">
        <Input name="email" type="email" autoComplete="email" required defaultValue={state?.email} />
      </Field>
      <Field label="密码" hint={isRegister ? "至少 8 位" : undefined}>
        <Input
          name="password"
          type="password"
          autoComplete={isRegister ? "new-password" : "current-password"}
          minLength={8}
          required
        />
      </Field>
      {isRegister && (
        <label className="flex items-start gap-2 text-sm text-stone-600">
          <input type="checkbox" name="consent" className="mt-1" required defaultChecked={state?.consent} key={String(state?.consent)} />
          <span>
            我同意本应用收集和处理我的饮食、运动、睡眠和身体数据，用于记录与健康评估。这些属于敏感个人信息，我可以随时导出或删除。
          </span>
        </label>
      )}
      <ErrorText>{state?.error}</ErrorText>
      <Button type="submit" disabled={pending}>
        {pending ? "请稍候…" : isRegister ? "注册" : "登录"}
      </Button>
      <p className="text-center text-sm text-stone-600">
        {isRegister ? (
          <>
            已有账号？<Link href="/login" className="text-teal-700 underline">登录</Link>
          </>
        ) : (
          <>
            还没有账号？<Link href="/register" className="text-teal-700 underline">注册</Link>
          </>
        )}
      </p>
    </form>
  );
}
