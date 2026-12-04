import type { FoodEstimate, FoodItemEstimate } from "./types";

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const round1 = (n: number) => Math.round(n * 10) / 10;

/**
 * 清洗模型输出：去掉空名和明显不合理的值，数值四舍五入到 0.1。
 * 热量与三大营养素严重不一致时（偏差超过 40%），以营养素换算的热量为准。
 */
export function normalizeEstimate(raw: FoodEstimate): FoodEstimate {
  const items: FoodItemEstimate[] = [];
  for (const it of raw.items) {
    const name = it.name.trim();
    if (!name) continue;
    const protein = clamp(it.protein_g, 0, 500);
    const carbs = clamp(it.carbs_g, 0, 1000);
    const fat = clamp(it.fat_g, 0, 500);
    let kcal = clamp(it.kcal, 0, 10000);
    const fromMacros = protein * 4 + carbs * 4 + fat * 9;
    if (fromMacros > 0 && Math.abs(kcal - fromMacros) / fromMacros > 0.4) kcal = fromMacros;
    items.push({
      name,
      amount_g: round1(clamp(it.amount_g, 0, 5000)),
      kcal: Math.round(kcal),
      protein_g: round1(protein),
      carbs_g: round1(carbs),
      fat_g: round1(fat),
      confidence: round1(clamp(it.confidence, 0, 1)),
    });
  }
  return { items, note: raw.note.trim() };
}
