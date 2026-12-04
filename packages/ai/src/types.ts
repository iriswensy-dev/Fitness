import { z } from "zod";

/** AI 识别出的一种食物（每项营养素为整份的量，而非每 100 g）。 */
export const FoodItemEstimateSchema = z.object({
  name: z.string().describe("食物名称，用简体中文，例如“牛肉面”“卤蛋”"),
  amount_g: z.number().describe("估算重量（克）；液体按毫升近似为克"),
  kcal: z.number().describe("这份食物的热量（千卡）"),
  protein_g: z.number().describe("蛋白质（克）"),
  carbs_g: z.number().describe("碳水化合物（克）"),
  fat_g: z.number().describe("脂肪（克）"),
  confidence: z.number().describe("对这一项识别和估算的把握，0 到 1"),
});

export const FoodEstimateSchema = z.object({
  items: z.array(FoodItemEstimateSchema).describe("识别出的每一种食物；无法识别任何食物时为空数组"),
  note: z.string().describe("一句话说明，例如份量不确定的原因；没有可留空字符串"),
});

export type FoodItemEstimate = z.infer<typeof FoodItemEstimateSchema>;
export type FoodEstimate = z.infer<typeof FoodEstimateSchema>;

export type ImageMediaType = "image/jpeg" | "image/png" | "image/webp" | "image/gif";

/**
 * 食物识别服务的统一接口。试用期用 Claude 实现，
 * 以后接入国内模型（如通义千问）时新增一个实现即可，调用方不变。
 */
export interface FoodRecognizer {
  readonly name: string;
  recognizePhoto(input: { imageBase64: string; mediaType: ImageMediaType; hint?: string }): Promise<FoodEstimate>;
  parseText(text: string): Promise<FoodEstimate>;
}

/** 识别失败时抛出，message 可直接展示给用户。 */
export class FoodRecognitionError extends Error {
  constructor(
    message: string,
    readonly reason: "not_configured" | "refused" | "no_result" | "upstream",
  ) {
    super(message);
    this.name = "FoodRecognitionError";
  }
}
