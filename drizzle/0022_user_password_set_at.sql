ALTER TABLE "users" ADD COLUMN "password_set_at" timestamp with time zone;--> statement-breakpoint
-- Existing users: whoever still has an unused first-access token (expired or not) never set a
-- password, so the column stays null for them; everyone else (the seeded admin included) gets
-- the time of the migration
UPDATE "users" SET "password_set_at" = now()
WHERE NOT EXISTS (
  SELECT 1 FROM "access_tokens" t
  WHERE t."user_id" = "users"."id" AND t."type" = 'FIRST_ACCESS' AND t."used_at" IS NULL
);
