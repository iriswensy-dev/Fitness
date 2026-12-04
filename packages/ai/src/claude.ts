import Anthropic from "@anthropic-ai/sdk";
import type { z } from "zod";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import { normalizeEstimate } from "./normalize";
import {
  normalizeQuickLog,
  QUICK_LOG_SYSTEM_PROMPT,
  QuickLogSchema,
  quickLogUserPrompt,
  type QuickLog,
  type QuickLogContext,
  type QuickLogParser,
} from "./quick-log";
import {
  FoodEstimateSchema,
  FoodRecognitionError,
  type FoodEstimate,
  type FoodRecognizer,
  type ImageMediaType,
} from "./types";

const SYSTEM_PROMPT = `你是营养师助手，负责从用户的食物照片或文字描述中估算每种食物的份量和营养。

- 按中国常见的做法和份量估算（例如一碗米饭约 150–200 g，一个鸡蛋约 50 g）。
- 菜品里看得出的油、酱汁要计入热量。
- 每种可区分的食物单独列一项；套餐、拼盘拆开列。
- 看不清或描述不明确时，按最常见的情况估算，并调低 confidence，在 note 里用一句话说明。
- 如果照片或描述里没有食物，返回空的 items，并在 note 里说明。`;

export interface ClaudeRecognizerOptions {
  /** 默认读取环境变量 ANTHROPIC_API_KEY。 */
  apiKey?: string;
  model?: string;
  client?: Anthropic;
}

export class ClaudeFoodRecognizer implements FoodRecognizer, QuickLogParser {
  readonly name = "claude";
  private readonly client: Anthropic;
  private readonly model: string;

  constructor(opts: ClaudeRecognizerOptions = {}) {
    this.client = opts.client ?? new Anthropic({ apiKey: opts.apiKey, timeout: 60_000, maxRetries: 1 });
    this.model = opts.model ?? "claude-opus-5-5";
  }

  recognizePhoto(input: { imageBase64: string; mediaType: ImageMediaType; hint?: string }) {
    return this.run([
      { type: "image", source: { type: "base64", media_type: input.mediaType, data: input.imageBase64 } },
      {
        type: "text",
        text: input.hint ? `识别这张照片里的食物。用户补充：${input.hint}` : "识别这张照片里的食物。",
      },
    ]);
  }

  parseText(text: string) {
    return this.run([{ type: "text", text: `用户这样描述吃了什么：${text}` }]);
  }

  async parseQuickLog(text: string, ctx: QuickLogContext): Promise<QuickLog> {
    const raw = await this.call(
      QuickLogSchema,
      QUICK_LOG_SYSTEM_PROMPT,
      [{ type: "text", text: quickLogUserPrompt(text, ctx) }],
      8000,
    );
    return normalizeQuickLog(raw);
  }

  private async run(content: Anthropic.Beta.BetaContentBlockParam[]): Promise<FoodEstimate> {
    return normalizeEstimate(await this.call(FoodEstimateSchema, SYSTEM_PROMPT, content, 4000));
  }

  private async call<S extends z.ZodType>(
    schema: S,
    system: string,
    content: Anthropic.Beta.BetaContentBlockParam[],
    maxTokens: number,
  ): Promise<z.infer<S>> {
    let response;
    try {
      response = await this.client.beta.messages.parse({
        model: this.model,
        max_tokens: maxTokens,
        // 识别抽取任务，低强度即可，响应更快。
        output_config: { effort: "low", format: betaZodOutputFormat(schema) },
        // 安全分类器误拒时，由服务端自动换用后备模型重试。
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system,
        messages: [{ role: "user", content }],
      });
    } catch (err) {
      if (err instanceof Anthropic.AuthenticationError) {
        throw new FoodRecognitionError("AI 服务密钥无效，请联系管理员", "not_configured");
      }
      if (err instanceof Anthropic.RateLimitError) {
        throw new FoodRecognitionError("AI 服务繁忙，请稍后再试", "upstream");
      }
      if (err instanceof Anthropic.APIError || err instanceof Anthropic.APIConnectionError) {
        throw new FoodRecognitionError("AI 识别暂时不可用，请稍后再试或手动填写", "upstream");
      }
      throw err;
    }

    if (response.stop_reason === "refusal") {
      throw new FoodRecognitionError("这条内容无法识别，请换个说法或手动填写", "refused");
    }
    if (!response.parsed_output) {
      throw new FoodRecognitionError("没有识别出结果，请重试或手动填写", "no_result");
    }
    return response.parsed_output as z.infer<S>;
  }
}
