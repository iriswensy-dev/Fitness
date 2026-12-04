import { describe, expect, it } from "vitest";
import { createFoodRecognizer, FoodRecognitionError, normalizeEstimate } from "./index";

describe("normalizeEstimate", () => {
  it("去掉空名、四舍五入、限制范围", () => {
    const out = normalizeEstimate({
      note: "  份量按一碗估算 ",
      items: [
        { name: " 牛肉面 ", amount_g: 500.04, kcal: 560.6, protein_g: 25.26, carbs_g: 80, fat_g: 15, confidence: 1.4 },
        { name: "  ", amount_g: 10, kcal: 10, protein_g: 0, carbs_g: 2, fat_g: 0, confidence: 0.5 },
      ],
    });
    expect(out.note).toBe("份量按一碗估算");
    expect(out.items).toHaveLength(1);
    expect(out.items[0]).toMatchObject({ name: "牛肉面", amount_g: 500, kcal: 561, protein_g: 25.3, confidence: 1 });
  });

  it("热量与营养素严重不符时按营养素换算", () => {
    const out = normalizeEstimate({
      note: "",
      items: [{ name: "卤蛋", amount_g: 50, kcal: 900, protein_g: 6, carbs_g: 1, fat_g: 5, confidence: 0.8 }],
    });
    expect(out.items[0].kcal).toBe(73); // 6×4 + 1×4 + 5×9
  });

  it("负数被截为 0", () => {
    const out = normalizeEstimate({
      note: "",
      items: [{ name: "黄瓜", amount_g: -5, kcal: -1, protein_g: -1, carbs_g: 0, fat_g: 0, confidence: -1 }],
    });
    expect(out.items[0]).toMatchObject({ amount_g: 0, kcal: 0, protein_g: 0, confidence: 0 });
  });
});

describe("createFoodRecognizer", () => {
  it("缺少密钥时给出可展示的错误", () => {
    expect(() => createFoodRecognizer({})).toThrow(FoodRecognitionError);
  });
  it("有密钥时返回 Claude 实现", () => {
    expect(createFoodRecognizer({ ANTHROPIC_API_KEY: "test" }).name).toBe("claude");
  });
  it("mock 返回固定结果", async () => {
    const r = createFoodRecognizer({ AI_PROVIDER: "mock" });
    expect((await r.parseText("x")).items).toHaveLength(2);
  });
  it("未知 provider 报错", () => {
    expect(() => createFoodRecognizer({ AI_PROVIDER: "x" })).toThrow(/不支持/);
  });
});
