-- Saved texts are now opening or closing texts (Settings → Texts), and a company can name one of each as its default for new quotes.
ALTER TABLE "quote_text_templates" ADD COLUMN IF NOT EXISTS "kind" text NOT NULL DEFAULT 'opening';
--> statement-breakpoint
ALTER TABLE "quote_text_templates" ADD COLUMN IF NOT EXISTS "is_default" boolean NOT NULL DEFAULT false;
--> statement-breakpoint
-- Texts saved so far could be used in either place: keep each one as an opening and add a closing copy (only the first time).
INSERT INTO "quote_text_templates" ("company_id", "name", "html", "kind", "created_at", "updated_at")
SELECT "company_id", "name", "html", 'closing', "created_at", "updated_at"
FROM "quote_text_templates" AS t
WHERE t."kind" = 'opening'
  AND NOT EXISTS (SELECT 1 FROM "quote_text_templates" c WHERE c."company_id" = t."company_id" AND c."kind" = 'closing');
--> statement-breakpoint
ALTER TABLE "quote_text_templates" ADD CONSTRAINT "quote_text_templates_kind_check" CHECK ("kind" IN ('opening', 'closing'));
--> statement-breakpoint
DROP INDEX IF EXISTS "quote_text_templates_company_id_idx";
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_text_templates_company_kind_idx" ON "quote_text_templates" USING btree ("company_id", "kind", "name");
--> statement-breakpoint
-- At most one default per company and kind.
CREATE UNIQUE INDEX IF NOT EXISTS "quote_text_templates_one_default_idx" ON "quote_text_templates" USING btree ("company_id", "kind") WHERE "is_default";
--> statement-breakpoint
-- The activities a company's quotes list under "included / not included" (Settings → Texts): new quotes start with them.
CREATE TABLE IF NOT EXISTS "quote_activity_templates" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"company_id" uuid NOT NULL,
	"description" text NOT NULL,
	"included" boolean DEFAULT true NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "quote_activity_templates" ADD CONSTRAINT "quote_activity_templates_company_id_companies_id_fk" FOREIGN KEY ("company_id") REFERENCES "public"."companies"("id") ON DELETE cascade ON UPDATE no action;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "quote_activity_templates_company_idx" ON "quote_activity_templates" USING btree ("company_id", "sort_order");
