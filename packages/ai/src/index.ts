import { ClaudeFoodRecognizer } from "./claude";
import { FoodRecognitionError, type FoodRecognizer } from "./types";

export * from "./types";

const MOCK_ESTIMATE = {
  note: "（测试数据）份量按常见一碗估算",
  items: [
    { name: "牛肉面", amount_g: 500, kcal: 550, protein_g: 25, carbs_g: 80, fat_g: 14, confidence: 0.8 },
    { name: "卤蛋", amount_g: 50, kcal: 75, protein_g: 6, carbs_g: 1, fat_g: 5, confidence: 0.9 },
  ],
};

const mockRecognizer: FoodRecognizer = {
  name: "mock",
  recognizePhoto: async () => structuredClone(MOCK_ESTIMATE),
  parseText: async () => structuredClone(MOCK_ESTIMATE),
};
export { normalizeEstimate } from "./normalize";
export { ClaudeFoodRecognizer } from "./claude";

/**
 * 按环境变量选择识别服务。
 * AI_PROVIDER=claude（默认）；mock 仅用于本地开发和测试。以后接入国内模型时在这里加分支。
 */
export function createFoodRecognizer(env: Record<string, string | undefined> = process.env): FoodRecognizer {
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
