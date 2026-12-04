"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { FoodEstimate } from "@fitness/ai";
import { recognizePhoto, recognizeText, saveMeal, type RecognizeResult } from "@/app/actions/diet";
import { emptyDraft, FoodFields, fromDraft, type FoodDraft } from "@/components/food-fields";
import { Button, ErrorText } from "@/components/ui";
import { compressImage } from "@/lib/image";
import type { MealType, RecentFood } from "@/lib/diet";

const MEAL_OPTIONS: [MealType, string][] = [
  ["breakfast", "早餐"],
  ["lunch", "午餐"],
  ["dinner", "晚餐"],
  ["snack", "加餐"],
];

type Mode = "photo" | "text" | "manual";
type Draft = FoodDraft & { key: number; aiConfidence?: number };

let nextKey = 1;
const withKey = (d: FoodDraft, aiConfidence?: number): Draft => ({ ...d, key: nextKey++, aiConfidence });

export function AddMeal({ date, initialMeal, recent }: { date: string; initialMeal: MealType; recent: RecentFood[] }) {
  const router = useRouter();
  const [meal, setMeal] = useState<MealType>(initialMeal);
  const [mode, setMode] = useState<Mode>("photo");
  const [source, setSource] = useState<"manual" | "photo_ai" | "text_ai">("manual");
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [note, setNote] = useState<string>();
  const [error, setError] = useState<string>();
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<string>();
  const [recognizing, startRecognize] = useTransition();
  const [saving, startSave] = useTransition();

  const applyResult = (res: RecognizeResult, src: "photo_ai" | "text_ai") => {
    if (!res.ok) {
      setError(res.error);
      return;
    }
    setError(undefined);
    setSource(src);
    setNote(res.estimate.note || undefined);
    setDrafts((prev) => [...prev, ...toDrafts(res.estimate)]);
  };

  const onPhoto = (file: File | undefined) => {
    if (!file) return;
    setPreview(URL.createObjectURL(file));
    startRecognize(async () => {
      const fd = new FormData();
      fd.set("photo", await compressImage(file));
      applyResult(await recognizePhoto(fd), "photo_ai");
    });
  };

  const onText = () => startRecognize(async () => applyResult(await recognizeText(text), "text_ai"));

  const addRecent = (f: RecentFood) =>
    setDrafts((prev) => [
      ...prev,
      withKey({
        name: f.name,
        amountG: f.amountG?.toString() ?? "",
        kcal: String(Math.round(f.kcal)),
        proteinG: String(f.proteinG),
        carbsG: String(f.carbsG),
        fatG: String(f.fatG),
      }),
    ]);

  const save = () =>
    startSave(async () => {
      const res = await saveMeal({
        date,
        mealType: meal,
        source,
        items: drafts.map((d) => ({ ...fromDraft(d), aiConfidence: d.aiConfidence ?? null })),
      });
      if (res.ok) router.push(`/diet?date=${date}`);
      else setError(res.error);
    });

  const totalKcal = Math.round(drafts.reduce((s, d) => s + (Number(d.kcal) || 0), 0));

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="餐次">
        {MEAL_OPTIONS.map(([v, label]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={meal === v}
            onClick={() => setMeal(v)}
            className={`rounded-lg py-2 text-sm ${meal === v ? "bg-teal-700 text-white" : "bg-white text-stone-700 ring-1 ring-stone-200"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="flex rounded-lg bg-stone-100 p-1 text-sm" role="tablist">
        {(
          [
            ["photo", "拍照识别"],
            ["text", "文字描述"],
            ["manual", "手动填写"],
          ] as const
        ).map(([m, label]) => (
          <button
            key={m}
            type="button"
            role="tab"
            aria-selected={mode === m}
            onClick={() => setMode(m)}
            className={`flex-1 rounded-md py-2 ${mode === m ? "bg-white font-medium shadow-sm" : "text-stone-500"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "photo" && (
        <label className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-stone-300 bg-white p-6 text-center">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={preview} alt="食物照片" className="mb-3 max-h-56 rounded-lg object-contain" />
          ) : (
            <span className="mb-1 text-3xl">📷</span>
          )}
          <span className="text-sm text-stone-600">{recognizing ? "正在识别…" : preview ? "换一张" : "拍照或从相册选择"}</span>
          <input
            type="file"
            accept="image/*"
            capture="environment"
            className="sr-only"
            disabled={recognizing}
            onChange={(e) => onPhoto(e.target.files?.[0])}
          />
        </label>
      )}

      {mode === "text" && (
        <div className="space-y-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={500}
            placeholder="例如：一碗牛肉面，加一个卤蛋，一杯无糖豆浆"
            className="w-full rounded-lg border border-stone-300 bg-white p-3 text-base outline-none focus:border-teal-600"
          />
          <Button type="button" onClick={onText} disabled={recognizing || !text.trim()}>
            {recognizing ? "正在识别…" : "识别"}
          </Button>
        </div>
      )}

      {mode === "manual" && (
        <Button type="button" onClick={() => setDrafts((p) => [...p, withKey(emptyDraft())])} className="bg-white !text-teal-700 ring-1 ring-teal-700">
          + 添加一种食物
        </Button>
      )}

      {recent.length > 0 && (
        <div>
          <p className="mb-2 text-sm text-stone-500">常吃</p>
          <div className="flex flex-wrap gap-2">
            {recent.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => addRecent(f)}
                className="rounded-full bg-white px-3 py-1 text-sm ring-1 ring-stone-200"
              >
                {f.name} <span className="text-stone-400">{Math.round(f.kcal)}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <ErrorText>{error}</ErrorText>

      {drafts.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="font-medium">确认后保存</h2>
            <span className="text-sm text-stone-500 tabular-nums">合计 {totalKcal} kcal</span>
          </div>
          {note && <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">{note}</p>}
          <ul className="space-y-3">
            {drafts.map((d) => (
              <li key={d.key} className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
                <FoodFields
                  value={d}
                  onChange={(v) => setDrafts((prev) => prev.map((x) => (x.key === d.key ? { ...x, ...v } : x)))}
                />
                <div className="mt-2 flex items-center justify-between text-xs">
                  <span className="text-stone-400">
                    {d.aiConfidence != null ? `AI 把握 ${Math.round(d.aiConfidence * 100)}%` : ""}
                  </span>
                  <button
                    type="button"
                    onClick={() => setDrafts((prev) => prev.filter((x) => x.key !== d.key))}
                    className="text-red-600"
                  >
                    移除
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "保存中…" : "保存"}
          </Button>
        </section>
      )}
    </div>
  );
}

function toDrafts(estimate: FoodEstimate): Draft[] {
  return estimate.items.map((it) =>
    withKey(
      {
        name: it.name,
        amountG: String(it.amount_g),
        kcal: String(it.kcal),
        proteinG: String(it.protein_g),
        carbsG: String(it.carbs_g),
        fatG: String(it.fat_g),
      },
      it.confidence,
    ),
  );
}
