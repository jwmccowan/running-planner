ALTER TABLE "activities" ADD COLUMN "actual_distance" double precision;--> statement-breakpoint
ALTER TABLE "activities" ADD COLUMN "actual_intense_distance" double precision;--> statement-breakpoint
-- Runs already marked done were run as planned
UPDATE "activities" SET "actual_distance" = "distance", "actual_intense_distance" = "intense_distance" WHERE "type" = 'run' AND "status" = 'completed';--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_actual_on_completed_runs" CHECK (("activities"."actual_distance" is not null) = ("activities"."type" = 'run' and coalesce("activities"."status" = 'completed', false)) and ("activities"."actual_distance" is null) = ("activities"."actual_intense_distance" is null));--> statement-breakpoint
ALTER TABLE "activities" ADD CONSTRAINT "activities_actual_intense_within_distance" CHECK ("activities"."actual_intense_distance" >= 0 and "activities"."actual_intense_distance" <= "activities"."actual_distance");