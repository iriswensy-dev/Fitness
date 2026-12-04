/**
 * 数据模型（需求文档第 4 节）。所有来源写入同一套表，用 source 区分。
 * 时间统一存 UTC（timestamptz），按用户时区展示；"date" 字段为用户本地日期。
 */
import {
  boolean,
  date,
  index,
  integer,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

export const sexEnum = pgEnum("sex", ["male", "female"]);
export const activityLevelEnum = pgEnum("activity_level", [
  "sedentary",
  "light",
  "moderate",
  "active",
  "very_active",
]);
export const goalEnum = pgEnum("goal", ["lose_fat", "gain_muscle", "maintain"]);
export const sourceEnum = pgEnum("source", [
  "manual",
  "photo_ai",
  "text_ai",
  "voice_ai",
  "screenshot_ai",
  "apple_health_export",
]);
export const mealTypeEnum = pgEnum("meal_type", ["breakfast", "lunch", "dinner", "snack"]);
export const workoutCategoryEnum = pgEnum("workout_category", ["strength", "cardio", "ball", "other"]);
export const bodyMetricTypeEnum = pgEnum("body_metric_type", ["weight", "waist", "body_fat", "resting_hr"]);
export const cycleFlowEnum = pgEnum("cycle_flow", ["none", "spotting", "light", "medium", "heavy"]);
export const importKindEnum = pgEnum("import_kind", ["apple_health", "screenshot"]);
export const importStatusEnum = pgEnum("import_status", ["pending", "processing", "done", "failed"]);

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: text("email").notNull().unique(),
  passwordHash: text("password_hash").notNull(),
  timezone: text("timezone").notNull().default("Asia/Shanghai"),
  createdAt: createdAt(),
});

export const profiles = pgTable("profiles", {
  userId: uuid("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  nickname: text("nickname"),
  heightCm: real("height_cm").notNull(),
  birthYear: smallint("birth_year").notNull(),
  sex: sexEnum("sex").notNull(),
  activityLevel: activityLevelEnum("activity_level").notNull(),
  goal: goalEnum("goal").notNull(),
  targetWeightKg: real("target_weight_kg"),
  /** 自定义每日热量调整（kcal），为空则按目标默认值。 */
  kcalAdjustment: integer("kcal_adjustment"),
  restingHr: smallint("resting_hr"),
  maxHr: smallint("max_hr"),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const meals = pgTable(
  "meals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    mealType: mealTypeEnum("meal_type").notNull(),
    photoUrl: text("photo_url"),
    source: sourceEnum("source").notNull().default("manual"),
    createdAt: createdAt(),
  },
  (t) => [index("meals_user_date_idx").on(t.userId, t.date)],
);

export const foodItems = pgTable("food_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  mealId: uuid("meal_id")
    .notNull()
    .references(() => meals.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  amountG: real("amount_g"),
  kcal: real("kcal").notNull(),
  proteinG: real("protein_g").notNull().default(0),
  carbsG: real("carbs_g").notNull().default(0),
  fatG: real("fat_g").notNull().default(0),
  aiConfidence: real("ai_confidence"),
});

export const exercises = pgTable("exercises", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull().unique(),
  primaryMuscle: text("primary_muscle").notNull(),
  secondaryMuscles: text("secondary_muscles").array().notNull().default([]),
});

export const workouts = pgTable(
  "workouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    startAt: timestamp("start_at", { withTimezone: true }).notNull(),
    durationMin: real("duration_min").notNull(),
    category: workoutCategoryEnum("category").notNull(),
    sportType: text("sport_type").notNull(),
    distanceKm: real("distance_km"),
    avgHr: smallint("avg_hr"),
    kcal: real("kcal"),
    srpe: smallint("srpe"),
    /** 训练负荷（AU），保存时由 @fitness/core 计算。 */
    load: integer("load"),
    note: text("note"),
    source: sourceEnum("source").notNull().default("manual"),
    externalId: text("external_id"),
    createdAt: createdAt(),
  },
  (t) => [
    index("workouts_user_start_idx").on(t.userId, t.startAt),
    uniqueIndex("workouts_source_external_uidx").on(t.userId, t.source, t.externalId),
  ],
);

export const strengthSets = pgTable("strength_sets", {
  id: uuid("id").primaryKey().defaultRandom(),
  workoutId: uuid("workout_id")
    .notNull()
    .references(() => workouts.id, { onDelete: "cascade" }),
  exerciseId: uuid("exercise_id")
    .notNull()
    .references(() => exercises.id),
  setIndex: smallint("set_index").notNull(),
  reps: smallint("reps").notNull(),
  weightKg: real("weight_kg").notNull(),
  rpe: real("rpe"),
});

export const sleepLogs = pgTable(
  "sleep_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    bedAt: timestamp("bed_at", { withTimezone: true }),
    wakeAt: timestamp("wake_at", { withTimezone: true }),
    durationMin: integer("duration_min"),
    quality: smallint("quality"),
    source: sourceEnum("source").notNull().default("manual"),
    externalId: text("external_id"),
  },
  (t) => [
    index("sleep_user_date_idx").on(t.userId, t.date),
    uniqueIndex("sleep_source_external_uidx").on(t.userId, t.source, t.externalId),
  ],
);

export const dailyCheckins = pgTable(
  "daily_checkins",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    energy: smallint("energy"),
    mood: smallint("mood"),
    stress: smallint("stress"),
    note: text("note"),
  },
  (t) => [uniqueIndex("checkins_user_date_uidx").on(t.userId, t.date)],
);

export const bodyMetrics = pgTable(
  "body_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    measuredAt: timestamp("measured_at", { withTimezone: true }).notNull(),
    type: bodyMetricTypeEnum("type").notNull(),
    value: real("value").notNull(),
    unit: text("unit").notNull(),
    source: sourceEnum("source").notNull().default("manual"),
    externalId: text("external_id"),
  },
  (t) => [
    index("body_metrics_user_type_idx").on(t.userId, t.type, t.measuredAt),
    uniqueIndex("body_metrics_source_external_uidx").on(t.userId, t.source, t.externalId),
  ],
);

export const dailyMetrics = pgTable(
  "daily_metrics",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    /** steps / active_kcal / resting_kcal 等 */
    type: text("type").notNull(),
    value: real("value").notNull(),
    source: sourceEnum("source").notNull(),
  },
  (t) => [uniqueIndex("daily_metrics_uidx").on(t.userId, t.date, t.type, t.source)],
);

export const imports = pgTable("imports", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  kind: importKindEnum("kind").notNull(),
  status: importStatusEnum("status").notNull().default("pending"),
  recordsCount: integer("records_count").notNull().default(0),
  error: text("error"),
  createdAt: createdAt(),
});

/** 月经期：每天一条。flow 不为 none/spotting 视为经期日，经期起止由连续经期日推算。 */
export const cycleLogs = pgTable(
  "cycle_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    date: date("date").notNull(),
    flow: cycleFlowEnum("flow").notNull(),
    /** 用户自己说的经期第几天（前几天没记录时用来显示）。 */
    reportedDay: smallint("reported_day"),
    symptoms: text("symptoms").array().notNull().default([]),
    note: text("note"),
    source: sourceEnum("source").notNull().default("manual"),
  },
  (t) => [uniqueIndex("cycle_logs_user_date_uidx").on(t.userId, t.date)],
);

/** 一句话录入的原文，便于追溯 AI 拆分结果。 */
export const quickLogs = pgTable("quick_logs", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  date: date("date").notNull(),
  text: text("text").notNull(),
  viaVoice: boolean("via_voice").notNull().default(false),
  recordsCount: integer("records_count").notNull().default(0),
  createdAt: createdAt(),
});
