"use client";

export type FoodDraft = {
  name: string;
  amountG: string;
  kcal: string;
  proteinG: string;
  carbsG: string;
  fatG: string;
};

export const emptyDraft = (): FoodDraft => ({ name: "", amountG: "", kcal: "", proteinG: "", carbsG: "", fatG: "" });

const cell =
  "w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm tabular-nums outline-none focus:border-teal-600";

/** 一种食物的可编辑字段：名称、重量、热量、三大营养素。 */
export function FoodFields({ value, onChange }: { value: FoodDraft; onChange: (v: FoodDraft) => void }) {
  const set = (k: keyof FoodDraft) => (e: React.ChangeEvent<HTMLInputElement>) => onChange({ ...value, [k]: e.target.value });
  return (
    <div className="space-y-2">
      <div className="grid grid-cols-[1fr_5.5rem] gap-2">
        <input aria-label="食物名称" placeholder="食物名称" value={value.name} onChange={set("name")} className={cell} />
        <input aria-label="重量（克）" placeholder="克" inputMode="decimal" value={value.amountG} onChange={set("amountG")} className={cell} />
      </div>
      <div className="grid grid-cols-4 gap-2 text-xs text-stone-500">
        {(
          [
            ["kcal", "热量 kcal"],
            ["proteinG", "蛋白 g"],
            ["carbsG", "碳水 g"],
            ["fatG", "脂肪 g"],
          ] as const
        ).map(([k, label]) => (
          <label key={k}>
            {label}
            <input aria-label={label} inputMode="decimal" value={value[k]} onChange={set(k)} className={cell} />
          </label>
        ))}
      </div>
    </div>
  );
}

/** 表单草稿转为提交给服务端的数字。 */
export function fromDraft(d: FoodDraft) {
  const n = (s: string) => (s.trim() === "" ? 0 : Number(s));
  return {
    name: d.name,
    amountG: d.amountG.trim() === "" ? null : Number(d.amountG),
    kcal: n(d.kcal),
    proteinG: n(d.proteinG),
    carbsG: n(d.carbsG),
    fatG: n(d.fatG),
  };
}
