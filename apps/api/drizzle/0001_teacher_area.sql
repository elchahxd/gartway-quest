ALTER TABLE "workspace" ADD COLUMN "gallery_key" text DEFAULT replace(gen_random_uuid()::text, '-', '') NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "workspace_gallery_key_key" ON "workspace" USING btree ("gallery_key");--> statement-breakpoint
CREATE INDEX "workspace_kind_idx" ON "workspace" USING btree ("kind");