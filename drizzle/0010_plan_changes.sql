CREATE TABLE "plan_changes" (
	"plan_id" text NOT NULL,
	"version" integer NOT NULL,
	"batch_id" text NOT NULL,
	"label" text NOT NULL,
	"changes" jsonb NOT NULL,
	"user_id" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "plan_changes_plan_id_batch_id_pk" PRIMARY KEY("plan_id","batch_id")
);
--> statement-breakpoint
ALTER TABLE "plan_changes" ADD CONSTRAINT "plan_changes_plan_id_plans_id_fk" FOREIGN KEY ("plan_id") REFERENCES "public"."plans"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plan_changes_plan_id_version_idx" ON "plan_changes" USING btree ("plan_id","version");