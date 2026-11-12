CREATE TABLE "specialties" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(80) NOT NULL,
	"description" varchar(255)
);
--> statement-breakpoint
CREATE UNIQUE INDEX "specialties_name_unique" ON "specialties" USING btree (lower(immutable_unaccent("name")));