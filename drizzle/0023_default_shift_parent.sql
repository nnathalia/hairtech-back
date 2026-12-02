CREATE TABLE "default_shifts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- The salon keeps a single default shift (RF18): the unique index on a constant allows one row
CREATE UNIQUE INDEX "default_shifts_single_row" ON "default_shifts" USING btree ((true));--> statement-breakpoint
-- The shift already exists in a database that has its ranges or work days
INSERT INTO "default_shifts" ("id")
SELECT gen_random_uuid()
WHERE EXISTS (SELECT 1 FROM "default_shift_ranges") OR EXISTS (SELECT 1 FROM "work_schedules");--> statement-breakpoint
-- The ranges belong to it, and every work day follows it while it has no ranges of its own (RN26)
ALTER TABLE "default_shift_ranges" ADD COLUMN "default_shift_id" uuid;--> statement-breakpoint
ALTER TABLE "work_schedules" ADD COLUMN "default_shift_id" uuid;--> statement-breakpoint
UPDATE "default_shift_ranges" SET "default_shift_id" = (SELECT "id" FROM "default_shifts");--> statement-breakpoint
UPDATE "work_schedules" SET "default_shift_id" = (SELECT "id" FROM "default_shifts");--> statement-breakpoint
ALTER TABLE "default_shift_ranges" ALTER COLUMN "default_shift_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "work_schedules" ALTER COLUMN "default_shift_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "default_shift_ranges" ADD CONSTRAINT "default_shift_ranges_default_shift_id_default_shifts_id_fk" FOREIGN KEY ("default_shift_id") REFERENCES "public"."default_shifts"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "work_schedules" ADD CONSTRAINT "work_schedules_default_shift_id_default_shifts_id_fk" FOREIGN KEY ("default_shift_id") REFERENCES "public"."default_shifts"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "default_shift_ranges_default_shift_id_idx" ON "default_shift_ranges" USING btree ("default_shift_id");--> statement-breakpoint
CREATE INDEX "work_schedules_default_shift_id_idx" ON "work_schedules" USING btree ("default_shift_id");
