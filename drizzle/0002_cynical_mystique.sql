CREATE TABLE "customers" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" varchar(120) NOT NULL,
	"phone" varchar(20) NOT NULL,
	"birth_date" date,
	"notes" text,
	CONSTRAINT "customers_phone_unique" UNIQUE("phone")
);
