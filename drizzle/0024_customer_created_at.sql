ALTER TABLE "customers" ADD COLUMN "created_at" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
-- Existing customers: the registration date was never stored, so the best estimate is the date
-- of their first appointment (any status), when there is one. The others keep the time of the
-- migration. The screens show only month and year ("Cliente desde fev 2026"), so midnight in the
-- database's time zone is close enough.
UPDATE "customers" c
SET "created_at" = first_appointment."date"::timestamptz
FROM (
  SELECT "customer_id", min("date") AS "date"
  FROM "appointments"
  GROUP BY "customer_id"
) first_appointment
WHERE first_appointment."customer_id" = c."id"
  AND first_appointment."date"::timestamptz < c."created_at";
