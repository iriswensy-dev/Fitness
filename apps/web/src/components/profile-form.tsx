"use client";

import { useActionState } from "react";
import { saveProfile, type ProfileState } from "@/app/actions/profile";
import { Button, ErrorText, Field, Input, Select } from "@/components/ui";

export type ProfileDefaults = {
  nickname?: string | null;
  sex?: "male" | "female";
  birthYear?: number;
  heightCm?: number;
  weightKg?: number | null;
  activityLevel?: string;
  goal?: string;
  targetWeightKg?: number | null;
  kcalAdjustment?: number | null;
};

export function ProfileForm({
  defaults = {},
  from,
}: {
  defaults?: ProfileDefaults;
  from: "onboarding" | "settings";
}) {
  const [state, action, pending] = useActionState<ProfileState, FormData>(saveProfile, undefined);

  return (
    <form action={action} className="space-y-4">
      <input type="hidden" name="from" value={from} />
      <Field label="昵称（选填）">
        <Input name="nickname" maxLength={30} defaultValue={defaults.nickname ?? ""} />
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="性别">
          <Select name="sex" required defaultValue={defaults.sex ?? ""}>
            <option value="" disabled>请选择</option>
            <option value="female">女</option>
            <option value="male">男</option>
          </Select>
        </Field>
        <Field label="出生年份">
          <Input name="birthYear" type="number" inputMode="numeric" required placeholder="1995" defaultValue={defaults.birthYear} />
        </Field>
        <Field label="身高（cm）">
          <Input name="heightCm" type="number" inputMode="decimal" step="0.1" required defaultValue={defaults.heightCm} />
        </Field>
        <Field label="当前体重（kg）">
          <Input name="weightKg" type="number" inputMode="decimal" step="0.1" required defaultValue={defaults.weightKg ?? undefined} />
        </Field>
      </div>
      <Field label="日常活动水平" hint="不含专门的训练，训练消耗会单独加回当天目标">
        <Select name="activityLevel" required defaultValue={defaults.activityLevel ?? ""}>
          <option value="" disabled>请选择</option>
          <option value="sedentary">久坐（办公室为主，很少走动）</option>
          <option value="light">轻度（每天步行 5000–8000 步）</option>
          <option value="moderate">中度（每天步行 8000 步以上）</option>
          <option value="active">较高（工作需要经常站立走动）</option>
          <option value="very_active">很高（体力劳动）</option>
        </Select>
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="目标">
          <Select name="goal" required defaultValue={defaults.goal ?? "lose_fat"}>
            <option value="lose_fat">减脂</option>
            <option value="gain_muscle">增肌</option>
            <option value="maintain">保持</option>
          </Select>
        </Field>
        <Field label="目标体重（选填）">
          <Input name="targetWeightKg" type="number" inputMode="decimal" step="0.1" defaultValue={defaults.targetWeightKg ?? undefined} />
        </Field>
      </div>
      <Field label="自定义每日热量调整（kcal，选填）" hint="留空按目标默认：减脂 −500，增肌 +250，保持 0">
        <Input name="kcalAdjustment" type="number" inputMode="numeric" step="10" defaultValue={defaults.kcalAdjustment ?? undefined} />
      </Field>
      <ErrorText>{state?.error}</ErrorText>
      {state?.ok && <p className="text-sm text-teal-700">已保存</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "保存中…" : from === "onboarding" ? "完成，开始使用" : "保存"}
      </Button>
    </form>
  );
}
