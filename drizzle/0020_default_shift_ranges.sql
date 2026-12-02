CREATE TABLE "default_shift_ranges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	CONSTRAINT "default_shift_ranges_time_check" CHECK ("default_shift_ranges"."end_time" > "default_shift_ranges"."start_time")
);
--> statement-breakpoint
-- Ranges of the default shift can't overlap. One may start exactly when the previous one ends
-- ("[)" = end not included). Times are placed on a fixed date to use tsrange.
ALTER TABLE "default_shift_ranges" ADD CONSTRAINT "default_shift_ranges_no_overlap" EXCLUDE USING gist (
	tsrange('2000-01-01'::date + "start_time", '2000-01-01'::date + "end_time", '[)') WITH &&
);--> statement-breakpoint
-- The salon keeps a single default shift (RF18): the one most work days use (by name on a
-- tie). Days that followed another shift keep its hours as their own time range, so no
-- professional's hours change.
INSERT INTO "work_time_ranges" ("work_schedule_id", "start_time", "end_time")
SELECT "w"."id", "s"."start_time", "s"."end_time"
FROM "work_schedules" "w"
JOIN "default_shifts" "s" ON "s"."id" = "w"."default_shift_id"
WHERE "w"."default_shift_id" <> (
	SELECT "s2"."id" FROM "default_shifts" "s2"
	LEFT JOIN "work_schedules" "w2" ON "w2"."default_shift_id" = "s2"."id"
	GROUP BY "s2"."id", "s2"."name"
	ORDER BY count("w2"."id") DESC, "s2"."name", "s2"."id"
	LIMIT 1
)
	AND NOT EXISTS (SELECT 1 FROM "work_time_ranges" "r" WHERE "r"."work_schedule_id" = "w"."id");--> statement-breakpoint
INSERT INTO "default_shift_ranges" ("start_time", "end_time")
SELECT "s"."start_time", "s"."end_time"
FROM "default_shifts" "s"
LEFT JOIN "work_schedules" "w" ON "w"."default_shift_id" = "s"."id"
GROUP BY "s"."id", "s"."name"
ORDER BY count("w"."id") DESC, "s"."name", "s"."id"
LIMIT 1;
