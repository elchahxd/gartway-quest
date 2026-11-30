CREATE TYPE "public"."workshop_decision_kind" AS ENUM('keep', 'change', 'drop', 'open');--> statement-breakpoint
CREATE TABLE "workshop_decision" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"task_id" text NOT NULL,
	"decision" "workshop_decision_kind" NOT NULL,
	"change" text DEFAULT '' NOT NULL,
	"changed_version" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "workshop_decision_change_length" CHECK (char_length("workshop_decision"."change") <= 300)
);
--> statement-breakpoint
ALTER TABLE "workshop_decision" ADD CONSTRAINT "workshop_decision_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "workshop_decision_workspace_task_key" ON "workshop_decision" USING btree ("workspace_id","task_id");