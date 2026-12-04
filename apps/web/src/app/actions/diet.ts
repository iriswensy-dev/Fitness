"use server";

import { revalidatePath } from "next/cache";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { createFoodRecognizer, FoodRecognitionError, type FoodEstimate, type ImageMediaType } from "@fitness/ai";
import { db, schema } from "@/db";
import { requireUser } from "@/lib/dal";
import { MEAL_TYPES } from "@/lib/diet";

export type RecognizeResult = { ok: true; estimate: FoodEstimate } | { ok: false; error: string };

const IMAGE_TYPES: ImageMediaType[] = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_IMAGE_BYTES = 3.5 * 1024 * 1024;

/** 拍照识别：formData 含 photo（图片文件）和可选 hint。 */
export async function recognizePhoto(formData: FormData): Promise<RecognizeResult> {
  await requireUser();
  const photo = formData.get("photo");
  if (!(photo instanceof File) || photo.size === 0) return { ok: false, error: "请先选择一张照片" };
  if (!IMAGE_TYPES.includes(photo.type as ImageMediaType)) {
    return { ok: false, error: "只支持 JPG、PNG、WebP 或 GIF 图片" };
  }
  if (photo.size > MAX_IMAGE_BYTES) return { ok: false, error: "图片太大，请换一张" };
  const hint = String(formData.get("hint") ?? "").trim().slice(0, 200) || undefined;

  const imageBase64 = Buffer.from(await photo.arrayBuffer()).toString("base64");
  const mediaType = photo.type as ImageMediaType;
  return runRecognition((r) => r.recognizePhoto({ imageBase64, mediaType, hint }));
}

/** 文字识别：例如“一碗牛肉面加一个卤蛋”。 */
export async function recognizeText(text: string): Promise<RecognizeResult> {
  await requireUser();
  const trimmed = text.trim();
  if (!trimmed) return { ok: false, error: "请描述你吃了什么" };
  if (trimmed.length > 500) return { ok: false, error: "描述太长了，请控制在 500 字以内" };
  return runRecognition((r) => r.parseText(trimmed));
}

async function runRecognition(
  fn: (r: ReturnType<typeof createFoodRecognizer>) => Promise<FoodEstimate>,
): Promise<RecognizeResult> {
  try {
    const estimate = await fn(createFoodRecognizer());
    if (estimate.items.length === 0) {
      return { ok: false, error: estimate.note || "没有识别出食物，请换个说法或手动填写" };
    }
    return { ok: true, estimate };
  } catch (err) {
    if (err instanceof FoodRecognitionError) return { ok: false, error: err.message };
    console.error("food recognition failed", err);
    return { ok: false, error: "识别失败，请稍后再试或手动填写" };
  }
}

const num = (max: number) => z.coerce.number().min(0).max(max);
const itemSchema = z.object({
  name: z.string().trim().min(1, "食物名称不能为空").max(60),
  amountG: num(5000).nullable(),
  kcal: num(10000),
  proteinG: num(500),
  carbsG: num(1000),
  fatG: num(500),
  aiConfidence: z.number().min(0).max(1).nullable().optional(),
});

const saveMealSchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  mealType: z.enum(MEAL_TYPES),
  source: z.enum(["manual", "photo_ai", "text_ai"]),
  items: z.array(itemSchema).min(1, "至少添加一种食物").max(30),
});

export type SaveMealInput = z.input<typeof saveMealSchema>;
export type ActionResult = { ok: true } | { ok: false; error: string };

export async function saveMeal(input: SaveMealInput): Promise<ActionResult> {
  const user = await requireUser();
  const parsed = saveMealSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  const { date, mealType, source, items } = parsed.data;

  await db.transaction(async (tx) => {
    const [meal] = await tx
      .insert(schema.meals)
      .values({ userId: user.id, date, mealType, source })
      .returning({ id: schema.meals.id });
    await tx.insert(schema.foodItems).values(
      items.map((it) => ({
        mealId: meal.id,
        name: it.name,
        amountG: it.amountG,
        kcal: it.kcal,
        proteinG: it.proteinG,
        carbsG: it.carbsG,
        fatG: it.fatG,
        aiConfidence: it.aiConfidence ?? null,
      })),
    );
  });

  revalidatePath("/diet");
  revalidatePath("/");
  return { ok: true };
}

/** 只返回属于当前用户的食物条目 id。 */
async function ownedFoodItem(userId: string, itemId: string) {
  const [row] = await db
    .select({ id: schema.foodItems.id, mealId: schema.foodItems.mealId })
    .from(schema.foodItems)
    .innerJoin(schema.meals, eq(schema.foodItems.mealId, schema.meals.id))
    .where(and(eq(schema.foodItems.id, itemId), eq(schema.meals.userId, userId)));
  return row ?? null;
}

const uuid = z.string().uuid();

export async function updateFoodItem(itemId: string, input: z.input<typeof itemSchema>): Promise<ActionResult> {
  const user = await requireUser();
  if (!uuid.safeParse(itemId).success) return { ok: false, error: "记录不存在" };
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0].message };
  if (!(await ownedFoodItem(user.id, itemId))) return { ok: false, error: "记录不存在" };

  const { name, amountG, kcal, proteinG, carbsG, fatG } = parsed.data;
  await db
    .update(schema.foodItems)
    .set({ name, amountG, kcal, proteinG, carbsG, fatG })
    .where(eq(schema.foodItems.id, itemId));
  revalidatePath("/diet");
  revalidatePath("/");
  return { ok: true };
}

export async function deleteFoodItem(itemId: string): Promise<ActionResult> {
  const user = await requireUser();
  if (!uuid.safeParse(itemId).success) return { ok: false, error: "记录不存在" };
  const owned = await ownedFoodItem(user.id, itemId);
  if (!owned) return { ok: false, error: "记录不存在" };

  await db.transaction(async (tx) => {
    await tx.delete(schema.foodItems).where(eq(schema.foodItems.id, itemId));
    // 这一餐删空了就把餐也删掉。
    const remaining = await tx
      .select({ id: schema.foodItems.id })
      .from(schema.foodItems)
      .where(eq(schema.foodItems.mealId, owned.mealId))
      .limit(1);
    if (remaining.length === 0) await tx.delete(schema.meals).where(eq(schema.meals.id, owned.mealId));
  });
  revalidatePath("/diet");
  revalidatePath("/");
  return { ok: true };
}
