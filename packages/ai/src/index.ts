import { ClaudeFoodRecognizer } from "./claude";
import type { QuickLog, QuickLogParser } from "./quick-log";
import { FoodRecognitionError, type FoodRecognizer } from "./types";

export * from "./types";

const MOCK_ESTIMATE = {
  note: "（测试数据）份量按常见一碗估算",
  items: [
    { name: "牛肉面", amount_g: 500, kcal: 550, protein_g: 25, carbs_g: 80, fat_g: 14, confidence: 0.8 },
    { name: "卤蛋", amount_g: 50, kcal: 75, protein_g: 6, carbs_g: 1, fat_g: 5, confidence: 0.9 },
  ],
};

const MOCK_QUICK_LOG: QuickLog = {
  meals: [{ meal_type: "lunch", items: structuredClone(MOCK_ESTIMATE.items) }],
  workouts: [
    {
      category: "strength",
      sport_type: "腿部力量训练",
      start_time: "16:00",
      duration_min: 60,
      distance_km: null,
      avg_hr: null,
      srpe: 7,
      kcal: 300,
      note: "深蹲、腿举",
    },
  ],
  sleep: { bed_time: "23:30", wake_time: "07:00", duration_min: null, quality: 3 },
  checkin: { energy: 2, mood: 3, stress: 3, note: "有点累" },
  body_metrics: [{ type: "weight", value: 59.6 }],
  cycle: { flow: "medium", period_day: 2, symptoms: ["腰酸"], note: "经期第二天" },
  unparsed: "",
};

const mockRecognizer: FoodRecognizer & QuickLogParser = {
  name: "mock",
  recognizePhoto: async () => structuredClone(MOCK_ESTIMATE),
  parseText: async () => structuredClone(MOCK_ESTIMATE),
  parseQuickLog: async () => structuredClone(MOCK_QUICK_LOG),
};
export { normalizeEstimate } from "./normalize";
export * from "./quick-log";
export { ClaudeFoodRecognizer } from "./claude";

/**
 * 按环境变量选择识别服务。
 * AI_PROVIDER=claude（默认）；mock 仅用于本地开发和测试。以后接入国内模型时在这里加分支。
 */
export function createFoodRecognizer(
  env: Record<string, string | undefined> = process.env,
): FoodRecognizer & QuickLogParser {
  const provider = env.AI_PROVIDER ?? "claude";
  switch (provider) {
    case "claude":
      if (!env.ANTHROPIC_API_KEY) {
        throw new FoodRecognitionError("AI 识别尚未配置（缺少 ANTHROPIC_API_KEY），请先手动填写", "not_configured");
      }
      return new ClaudeFoodRecognizer({ apiKey: env.ANTHROPIC_API_KEY, model: env.ANTHROPIC_MODEL });
    case "mock":
      // 仅供本地开发和端到端测试：不调用任何外部服务，返回固定结果。
      return mockRecognizer;
    default:
      throw new FoodRecognitionError(`不支持的 AI_PROVIDER：${provider}`, "not_configured");
  }
}
