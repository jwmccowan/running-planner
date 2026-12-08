ALTER TABLE "activities" ADD COLUMN "position" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
-- Same-day order wasn't stored before, so existing activities are numbered by date, then id; each save renumbers
UPDATE "activities" AS a SET "position" = numbered.n
FROM (
  SELECT "plan_id", "id", (row_number() OVER (PARTITION BY "plan_id" ORDER BY "date", "id") - 1)::integer AS n
  FROM "activities"
) AS numbered
WHERE a."plan_id" = numbered."plan_id" AND a."id" = numbered."id";
