"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { QuickLog as QuickLogData } from "@fitness/ai";
import { parseQuickLog, saveQuickLog } from "@/app/actions/quick-log";
import { FoodFields, fromDraft, type FoodDraft } from "@/components/food-fields";
import { Button, ErrorText } from "@/components/ui";
import { useSpeechRecognition } from "@/lib/use-speech";

const MEAL_LABEL = { breakfast: "早餐", lunch: "午餐", dinner: "晚餐", snack: "加餐" } as const;
const CATEGORY_LABEL = { strength: "力量", cardio: "有氧", ball: "球类", other: "其他" } as const;
const METRIC_LABEL = { weight: ["体重", "kg"], waist: ["腰围", "cm"], body_fat: ["体脂率", "%"], resting_hr: ["静息心率", "次/分"] } as const;
const FLOW_LABEL = { none: "无", spotting: "点滴", light: "少", medium: "中", heavy: "多" } as const;

const input =
  "w-full rounded-md border border-stone-300 bg-white px-2 py-1.5 text-sm tabular-nums outline-none focus:border-teal-600";

export function QuickLog() {
  const router = useRouter();
  const [text, setText] = useState("");
  const [viaVoice, setViaVoice] = useState(false);
  const [log, setLog] = useState<QuickLogData | null>(null);
  const [error, setError] = useState<string>();
  const [saved, setSaved] = useState<number>();
  const [parsing, startParse] = useTransition();
  const [saving, startSave] = useTransition();
  const speech = useSpeechRecognition((t) => {
    setViaVoice(true);
    setText((prev) => (prev ? prev + "，" : "") + t);
  });

  const parse = () =>
    startParse(async () => {
      setSaved(undefined);
      const res = await parseQuickLog(text);
      if (res.ok) {
        setLog(res.log);
        setVer((v) => v + 1);
        setError(undefined);
      } else setError(res.error);
    });

  const save = () =>
    startSave(async () => {
      if (!log) return;
      const res = await saveQuickLog({ text, viaVoice, log });
      if (res.ok) {
        setSaved(res.count);
        setLog(null);
        setText("");
        setViaVoice(false);
        router.refresh();
      } else setError(res.error);
    });

  const update = (fn: (l: QuickLogData) => QuickLogData) => setLog((l) => (l ? fn(structuredClone(l)) : l));
  // 删除卡片后下标会变，递增版本号让输入框按新数据重新挂载。
  const [ver, setVer] = useState(0);
  const remove = (fn: (l: QuickLogData) => QuickLogData) => {
    update(fn);
    setVer((v) => v + 1);
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
        <textarea
          value={speech.listening && speech.interim ? `${text}${text ? "，" : ""}${speech.interim}` : text}
          onChange={(e) => setText(e.target.value)}
          rows={4}
          maxLength={1000}
          placeholder="说一句或写一段，例如：中午吃了一碗牛肉面加个卤蛋，下午练腿一小时有点累，昨晚 11 点半睡 7 点起，月经第二天有点腰酸"
          className="w-full resize-none text-base outline-none"
        />
        <div className="flex items-center gap-2">
          {speech.supported ? (
            <button
              type="button"
              onClick={speech.listening ? speech.stop : speech.start}
              className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-xl ${
                speech.listening ? "animate-pulse bg-red-600 text-white" : "bg-teal-50 text-teal-700"
              }`}
              aria-label={speech.listening ? "停止语音输入" : "开始语音输入"}
            >
              {speech.listening ? "■" : "🎤"}
            </button>
          ) : (
            <span className="text-xs text-stone-500">可以用输入法键盘上的麦克风语音输入</span>
          )}
          <span className="flex-1 text-xs text-stone-500">{speech.listening ? "正在听，说完点停止" : ""}</span>
          <button
            type="button"
            onClick={parse}
            disabled={parsing || speech.listening || !text.trim()}
            className="rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-medium text-white disabled:opacity-50"
          >
            {parsing ? "整理中…" : "AI 整理"}
          </button>
        </div>
        {speech.error && <p className="mt-2 text-xs text-red-600">{speech.error}</p>}
      </div>

      <ErrorText>{error}</ErrorText>
      {saved != null && <p className="rounded-lg bg-teal-50 px-3 py-2 text-sm text-teal-800">已保存 {saved} 条记录</p>}

      {log && (
        <section className="space-y-3">
          <h2 className="font-medium">确认后保存</h2>

          {log.meals.map((meal, mi) => (
            <Card
              key={`${ver}-meal-${mi}`}
              title={`饮食 · ${MEAL_LABEL[meal.meal_type]}`}
              onRemove={() => remove((l) => ({ ...l, meals: l.meals.filter((_, i) => i !== mi) }))}
            >
              <select
                aria-label="餐次"
                value={meal.meal_type}
                onChange={(e) => update((l) => ((l.meals[mi].meal_type = e.target.value as keyof typeof MEAL_LABEL), l))}
                className={`${input} mb-2`}
              >
                {Object.entries(MEAL_LABEL).map(([v, label]) => (
                  <option key={v} value={v}>
                    {label}
                  </option>
                ))}
              </select>
              <ul className="space-y-3">
                {meal.items.map((it, ii) => (
                  <li key={ii}>
                    <ItemEditor
                      item={it}
                      onChange={(next) => update((l) => ((l.meals[mi].items[ii] = next), l))}
                    />
                  </li>
                ))}
              </ul>
            </Card>
          ))}

          {log.workouts.map((w, wi) => (
            <Card
              key={`${ver}-w-${wi}`}
              title={`训练 · ${CATEGORY_LABEL[w.category]}`}
              onRemove={() => remove((l) => ({ ...l, workouts: l.workouts.filter((_, i) => i !== wi) }))}
            >
              <div className="grid grid-cols-2 gap-2 text-xs text-stone-500">
                <label className="col-span-2">
                  运动
                  <input
                    className={input}
                    value={w.sport_type}
                    onChange={(e) => update((l) => ((l.workouts[wi].sport_type = e.target.value), l))}
                  />
                </label>
                <NumField label="时长（分钟）" value={w.duration_min} onChange={(v) => update((l) => ((l.workouts[wi].duration_min = v ?? 0), l))} />
                <NumField label="疲劳度 1–10" value={w.srpe} onChange={(v) => update((l) => ((l.workouts[wi].srpe = v), l))} />
                <NumField label="消耗 kcal" value={w.kcal} onChange={(v) => update((l) => ((l.workouts[wi].kcal = v ?? 0), l))} />
                <NumField label="平均心率" value={w.avg_hr} onChange={(v) => update((l) => ((l.workouts[wi].avg_hr = v), l))} />
              </div>
              {w.note && <p className="mt-2 text-xs text-stone-500">{w.note}</p>}
            </Card>
          ))}

          {log.sleep && (
            <Card title="睡眠" onRemove={() => remove((l) => ({ ...l, sleep: null }))}>
              <div className="grid grid-cols-3 gap-2 text-xs text-stone-500">
                <label>
                  入睡
                  <input
                    type="time"
                    className={input}
                    value={log.sleep.bed_time ?? ""}
                    onChange={(e) => update((l) => ((l.sleep!.bed_time = e.target.value || null), l))}
                  />
                </label>
                <label>
                  起床
                  <input
                    type="time"
                    className={input}
                    value={log.sleep.wake_time ?? ""}
                    onChange={(e) => update((l) => ((l.sleep!.wake_time = e.target.value || null), l))}
                  />
                </label>
                <ScoreField label="质量" value={log.sleep.quality} onChange={(v) => update((l) => ((l.sleep!.quality = v), l))} />
              </div>
            </Card>
          )}

          {log.checkin && (
            <Card title="状态" onRemove={() => remove((l) => ({ ...l, checkin: null }))}>
              <div className="grid grid-cols-3 gap-2 text-xs text-stone-500">
                <ScoreField label="精力" value={log.checkin.energy} onChange={(v) => update((l) => ((l.checkin!.energy = v), l))} />
                <ScoreField label="情绪" value={log.checkin.mood} onChange={(v) => update((l) => ((l.checkin!.mood = v), l))} />
                <ScoreField label="压力" value={log.checkin.stress} onChange={(v) => update((l) => ((l.checkin!.stress = v), l))} />
              </div>
              {log.checkin.note && <p className="mt-2 text-xs text-stone-500">{log.checkin.note}</p>}
            </Card>
          )}

          {log.body_metrics.map((b, bi) => (
            <Card
              key={`${ver}-b-${bi}`}
              title={`身体 · ${METRIC_LABEL[b.type][0]}`}
              onRemove={() => remove((l) => ({ ...l, body_metrics: l.body_metrics.filter((_, i) => i !== bi) }))}
            >
              <div className="text-xs text-stone-500">
                <NumField
                  label={METRIC_LABEL[b.type][1]}
                  value={b.value}
                  onChange={(v) => update((l) => ((l.body_metrics[bi].value = v ?? 0), l))}
                />
              </div>
            </Card>
          ))}

          {log.cycle && (
            <Card title="月经期" onRemove={() => remove((l) => ({ ...l, cycle: null }))}>
              <div className="grid grid-cols-3 gap-2 text-xs text-stone-500">
                <NumField
                  label="经期第几天"
                  value={log.cycle.period_day}
                  onChange={(v) => update((l) => ((l.cycle!.period_day = v), l))}
                />
                <label>
                  经量
                  <select
                    className={input}
                    value={log.cycle.flow}
                    onChange={(e) => update((l) => ((l.cycle!.flow = e.target.value as keyof typeof FLOW_LABEL), l))}
                  >
                    {Object.entries(FLOW_LABEL).map(([v, label]) => (
                      <option key={v} value={v}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  症状
                  <input
                    className={input}
                    value={log.cycle.symptoms.join("，")}
                    onChange={(e) =>
                      update((l) => ((l.cycle!.symptoms = e.target.value.split(/[,，、\s]+/).filter(Boolean)), l))
                    }
                  />
                </label>
              </div>
            </Card>
          )}

          {log.unparsed && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800">没能归类的内容：{log.unparsed}</p>
          )}

          <Button type="button" onClick={save} disabled={saving}>
            {saving ? "保存中…" : "全部保存"}
          </Button>
        </section>
      )}
    </div>
  );
}

function Card({ title, onRemove, children }: { title: string; onRemove: () => void; children: React.ReactNode }) {
  return (
    <div className="rounded-xl bg-white p-3 ring-1 ring-stone-200">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-medium">{title}</h3>
        <button type="button" onClick={onRemove} className="text-xs text-red-600">
          不记这条
        </button>
      </div>
      {children}
    </div>
  );
}

type FoodItem = QuickLogData["meals"][number]["items"][number];

/** 保留输入中的字符串（如 "12."），只把解析后的数字交给上层。 */
function ItemEditor({ item, onChange }: { item: FoodItem; onChange: (next: FoodItem) => void }) {
  const [draft, setDraft] = useState<FoodDraft>(() => toDraft(item));
  return (
    <FoodFields
      value={draft}
      onChange={(d) => {
        setDraft(d);
        const f = fromDraft(d);
        onChange({
          ...item,
          name: f.name,
          amount_g: f.amountG ?? 0,
          kcal: f.kcal || 0,
          protein_g: f.proteinG || 0,
          carbs_g: f.carbsG || 0,
          fat_g: f.fatG || 0,
        });
      }}
    />
  );
}

function NumField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  const [text, setText] = useState(value == null ? "" : String(value));
  return (
    <label className="block">
      {label}
      <input
        inputMode="decimal"
        className={input}
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          const s = e.target.value.trim();
          onChange(s === "" || Number.isNaN(Number(s)) ? null : Number(s));
        }}
      />
    </label>
  );
}

function ScoreField({ label, value, onChange }: { label: string; value: number | null; onChange: (v: number | null) => void }) {
  return (
    <label className="block">
      {label}
      <select className={input} value={value ?? ""} onChange={(e) => onChange(e.target.value ? Number(e.target.value) : null)}>
        <option value="">—</option>
        {[1, 2, 3, 4, 5].map((n) => (
          <option key={n} value={n}>
            {n}
          </option>
        ))}
      </select>
    </label>
  );
}

function toDraft(it: FoodItem): FoodDraft {
  return {
    name: it.name,
    amountG: String(it.amount_g),
    kcal: String(it.kcal),
    proteinG: String(it.protein_g),
    carbsG: String(it.carbs_g),
    fatG: String(it.fat_g),
  };
}
