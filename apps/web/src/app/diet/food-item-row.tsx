"use client";

import { useState, useTransition } from "react";
import { deleteFoodItem, updateFoodItem } from "@/app/actions/diet";
import { FoodFields, fromDraft, type FoodDraft } from "@/components/food-fields";
import type { FoodRow } from "@/lib/diet";

export function FoodItemRow({ item }: { item: FoodRow }) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<FoodDraft>(() => toDraft(item));
  const [error, setError] = useState<string>();
  const [pending, startTransition] = useTransition();

  const save = () =>
    startTransition(async () => {
      const res = await updateFoodItem(item.id, fromDraft(draft));
      if (res.ok) {
        setEditing(false);
        setError(undefined);
      } else setError(res.error);
    });

  const remove = () =>
    startTransition(async () => {
      const res = await deleteFoodItem(item.id);
      if (!res.ok) setError(res.error);
    });

  if (!editing) {
    return (
      <li className="flex items-center justify-between py-2">
        <button type="button" onClick={() => setEditing(true)} className="min-w-0 flex-1 text-left">
          <span className="block truncate">{item.name}</span>
          <span className="text-xs text-stone-500 tabular-nums">
            {item.amountG != null ? `${item.amountG} g · ` : ""}蛋白 {item.proteinG} · 碳水 {item.carbsG} · 脂肪 {item.fatG}
          </span>
        </button>
        <span className="ml-3 shrink-0 tabular-nums">{Math.round(item.kcal)} kcal</span>
      </li>
    );
  }

  return (
    <li className="space-y-2 py-3">
      <FoodFields value={draft} onChange={setDraft} />
      {error && <p className="text-sm text-red-600">{error}</p>}
      <div className="flex gap-2 text-sm">
        <button type="button" onClick={save} disabled={pending} className="rounded-lg bg-teal-700 px-3 py-1.5 text-white disabled:opacity-60">
          保存
        </button>
        <button
          type="button"
          onClick={() => {
            setDraft(toDraft(item));
            setEditing(false);
          }}
          className="rounded-lg px-3 py-1.5 text-stone-600"
        >
          取消
        </button>
        <button type="button" onClick={remove} disabled={pending} className="ml-auto rounded-lg px-3 py-1.5 text-red-600">
          删除
        </button>
      </div>
    </li>
  );
}

function toDraft(item: FoodRow): FoodDraft {
  return {
    name: item.name,
    amountG: item.amountG?.toString() ?? "",
    kcal: String(Math.round(item.kcal)),
    proteinG: String(item.proteinG),
    carbsG: String(item.carbsG),
    fatG: String(item.fatG),
  };
}
