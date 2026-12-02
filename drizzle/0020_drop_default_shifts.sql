-- Work days no longer reference a shift: dropping the column also drops its foreign key and index
ALTER TABLE "work_schedules" DROP COLUMN "default_shift_id";--> statement-breakpoint
DROP TABLE "default_shifts";
