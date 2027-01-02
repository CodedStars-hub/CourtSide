ALTER TABLE "settings" ADD COLUMN "projects" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "settings" ADD COLUMN "project_scope" text DEFAULT 'all' NOT NULL;