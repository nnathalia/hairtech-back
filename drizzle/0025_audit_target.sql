ALTER TABLE "audit_logs" ADD COLUMN "target_id" uuid;--> statement-breakpoint
ALTER TABLE "audit_logs" ADD COLUMN "target_name" varchar(300);--> statement-breakpoint
-- Older records: the target was written in the description as "Name (id) — ..." or "ID id — ...".
-- Move it to the new columns and take the id out of the text.
UPDATE "audit_logs" SET
  "target_id" = (regexp_match("description", '^(.*?) \(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)'))[2]::uuid,
  "target_name" = left((regexp_match("description", '^(.*?) \(([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\)'))[1], 300),
  "description" = regexp_replace("description", '^(.*?) \([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\)', '\1')
WHERE "description" ~ '^.*? \([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\)';--> statement-breakpoint
UPDATE "audit_logs" SET
  "target_id" = substring("description" from 4 for 36)::uuid,
  "description" = 'registro' || substring("description" from 40)
WHERE "description" ~ '^ID [0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';--> statement-breakpoint
-- No em-dashes in the text: the parts are separated by "; " and appointments are named
-- "Customer, Service, date time". The target's name is converted first, as a whole.
UPDATE "audit_logs" SET
  "description" = CASE
    WHEN "target_name" IS NOT NULL AND left("description", length("target_name")) = "target_name"
      THEN replace("target_name", ' — ', ', ') || replace(substr("description", length("target_name") + 1), ' — ', '; ')
    ELSE replace("description", ' — ', '; ')
  END,
  "target_name" = replace("target_name", ' — ', ', ')
WHERE "description" LIKE '% — %' OR "target_name" LIKE '% — %';--> statement-breakpoint
CREATE INDEX "audit_logs_target_id_idx" ON "audit_logs" USING btree ("target_id");
