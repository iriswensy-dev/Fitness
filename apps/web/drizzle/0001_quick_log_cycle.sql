CREATE TYPE "public"."cycle_flow" AS ENUM('none', 'spotting', 'light', 'medium', 'heavy');--> statement-breakpoint
ALTER TYPE "public"."source" ADD VALUE 'voice_ai' BEFORE 'screenshot_ai';--> statement-breakpoint
CREATE TABLE "cycle_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"flow" "cycle_flow" NOT NULL,
	"symptoms" text[] DEFAULT '{}' NOT NULL,
	"note" text,
	"source" "source" DEFAULT 'manual' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quick_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"date" date NOT NULL,
	"text" text NOT NULL,
	"via_voice" boolean DEFAULT false NOT NULL,
	"records_count" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cycle_logs" ADD CONSTRAINT "cycle_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quick_logs" ADD CONSTRAINT "quick_logs_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cycle_logs_user_date_uidx" ON "cycle_logs" USING btree ("user_id","date");