CREATE TABLE "default_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(80) NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	CONSTRAINT "default_shifts_time_check" CHECK ("default_shifts"."end_time" > "default_shifts"."start_time")
);
--> statement-breakpoint
CREATE TABLE "work_schedules" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"professional_id" uuid NOT NULL,
	"day_of_week" smallint NOT NULL,
	"default_shift_id" uuid,
	"start_time" time,
	"end_time" time,
	CONSTRAINT "work_schedules_professional_day_unique" UNIQUE("professional_id","day_of_week"),
	CONSTRAINT "work_schedules_day_check" CHECK ("work_schedules"."day_of_week" between 1 and 7),
	CONSTRAINT "work_schedules_hours_check" CHECK (("work_schedules"."default_shift_id" is not null and "work_schedules"."start_time" is null and "work_schedules"."end_time" is null)
        or ("work_schedules"."default_shift_id" is null and "work_schedules"."start_time" is not null and "work_schedules"."end_time" is not null
          and "work_schedules"."end_time" > "work_schedules"."start_time"))
);
--> statement-breakpoint
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_professional_id_professionals_id_fk" FOREIGN KEY ("professional_id") REFERENCES "public"."professionals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_default_shift_id_default_shifts_id_fk" FOREIGN KEY ("default_shift_id") REFERENCES "public"."default_shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "default_shifts_name_unique" ON "default_shifts" USING btree (lower(immutable_unaccent("name")));--> statement-breakpoint
CREATE INDEX "work_schedules_default_shift_id_idx" ON "work_schedules" USING btree ("default_shift_id");--> statement-breakpoint
-- Professionals registered before default shifts: their work days move to work_schedules using
-- an "Integral" shift (08:00 to 18:00), which the admin can edit. Days go from 0 = Sunday ...
-- 6 = Saturday to ISO 8601 (1 = Monday ... 7 = Sunday). The shift is only created if needed.
WITH "shift" AS (
	INSERT INTO "default_shifts" ("name", "start_time", "end_time")
	SELECT 'Integral', '08:00', '18:00'
	WHERE EXISTS (SELECT 1 FROM "professional_work_days")
	RETURNING "id"
)
INSERT INTO "work_schedules" ("professional_id", "day_of_week", "default_shift_id")
SELECT "d"."professional_id", CASE WHEN "d"."day_of_week" = 0 THEN 7 ELSE "d"."day_of_week" END, "shift"."id"
FROM "professional_work_days" "d" CROSS JOIN "shift";