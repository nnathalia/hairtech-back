-- Two active appointments (not CANCELED or NO_SHOW) of the same professional can't overlap in
-- time. Enforced by the database, so concurrent bookings can't both win. An appointment that
-- ends exactly when the next one starts is fine ("[)" = end not included).
-- btree_gist lets the exclusion constraint compare professional_id (a uuid) with "=".
CREATE EXTENSION IF NOT EXISTS btree_gist;
--> statement-breakpoint
ALTER TABLE "appointments" ADD CONSTRAINT "appointments_no_overlap" EXCLUDE USING gist (
  "professional_id" WITH =,
  tsrange(
    "date" + "start_time",
    "date" + "start_time" + make_interval(mins => "duration_min"),
    '[)'
  ) WITH &&
) WHERE ("status" NOT IN ('CANCELED', 'NO_SHOW'));
