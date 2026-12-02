ALTER TABLE "audit_logs" ADD COLUMN "user_role" "user_role";--> statement-breakpoint
-- Older records: the role at the time is unknown, so use the user's current role
UPDATE "audit_logs" SET "user_role" = "users"."role" FROM "users" WHERE "users"."id" = "audit_logs"."user_id";--> statement-breakpoint
CREATE INDEX "audit_logs_user_role_idx" ON "audit_logs" USING btree ("user_role");
