CREATE TABLE "work_time_ranges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"work_schedule_id" uuid NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	CONSTRAINT "work_time_ranges_time_check" CHECK ("work_time_ranges"."end_time" > "work_time_ranges"."start_time")
);
--> statement-breakpoint
ALTER TABLE "work_time_ranges" ADD CONSTRAINT "work_time_ranges_work_schedule_id_work_schedules_id_fk" FOREIGN KEY ("work_schedule_id") REFERENCES "public"."work_schedules"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "work_time_ranges_work_schedule_id_idx" ON "work_time_ranges" USING btree ("work_schedule_id");--> statement-breakpoint
-- Ranges of the same work day can't overlap. One may start exactly when the previous one ends
-- ("[)" = end not included). Times are placed on a fixed date to use tsrange; btree_gist
-- (migration 0011) lets the constraint compare work_schedule_id with "=".
ALTER TABLE "work_time_ranges" ADD CONSTRAINT "work_time_ranges_no_overlap" EXCLUDE USING gist (
	"work_schedule_id" WITH =,
	tsrange('2000-01-01'::date + "start_time", '2000-01-01'::date + "end_time", '[)') WITH &&
);--> statement-breakpoint
-- Days that had hours of their own keep them, now as their single time range
INSERT INTO "work_time_ranges" ("work_schedule_id", "start_time", "end_time")
SELECT "id", "start_time", "end_time" FROM "work_schedules" WHERE "default_shift_id" IS NULL;--> statement-breakpoint
-- The old check forbids a day with both a shift and hours of its own: drop it before the update
ALTER TABLE "work_schedules" DROP CONSTRAINT "work_schedules_hours_check";--> statement-breakpoint
-- Every day now has a default shift (used when it has no ranges). Those days get the first
-- shift registered, which is created as "Integral" (08:00 to 18:00) only if none exists.
INSERT INTO "default_shifts" ("name", "start_time", "end_time")
SELECT 'Integral', '08:00', '18:00'
WHERE EXISTS (SELECT 1 FROM "work_schedules" WHERE "default_shift_id" IS NULL)
	AND NOT EXISTS (SELECT 1 FROM "default_shifts");--> statement-breakpoint
UPDATE "work_schedules"
SET "default_shift_id" = (SELECT "id" FROM "default_shifts" ORDER BY "name", "id" LIMIT 1)
WHERE "default_shift_id" IS NULL;--> statement-breakpoint
ALTER TABLE "work_schedules" ALTER COLUMN "default_shift_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "work_schedules" DROP COLUMN "start_time";--> statement-breakpoint
ALTER TABLE "work_schedules" DROP COLUMN "end_time";
