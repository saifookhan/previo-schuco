-- The client's six quote statuses: draft = In inserimento, invoiced = Finalizzata, accepted = Offerta vinta,
-- plus these three. Adding enum values is idempotent and leaves the previous app version working.
ALTER TYPE "quote_status" ADD VALUE IF NOT EXISTS 'lost';
--> statement-breakpoint
ALTER TYPE "quote_status" ADD VALUE IF NOT EXISTS 'on_hold';
--> statement-breakpoint
ALTER TYPE "quote_status" ADD VALUE IF NOT EXISTS 'archived';
