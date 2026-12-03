-- The company audit page narrowed to a record type keeps the newest-first keyset order on one index.
CREATE INDEX IF NOT EXISTS "audit_log_company_type_created_idx" ON "audit_log" USING btree ("effective_company_id","resource_type","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);
