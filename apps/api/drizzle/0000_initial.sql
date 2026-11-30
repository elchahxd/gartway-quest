CREATE TYPE "public"."deletion_entity" AS ENUM('workspace', 'class_session', 'group', 'image_contribution', 'teacher');--> statement-breakpoint
CREATE TYPE "public"."deletion_reason" AS ENUM('teacher_request', 'expiry', 'demo_reset');--> statement-breakpoint
CREATE TYPE "public"."event_type" AS ENUM('E1', 'E2', 'E3', 'E4', 'E5', 'E6', 'E7', 'E8', 'E9', 'E10');--> statement-breakpoint
CREATE TYPE "public"."release_decision_kind" AS ENUM('released', 'rejected', 'revoked');--> statement-breakpoint
CREATE TYPE "public"."time_budget" AS ENUM('lesson', 'project_day', 'excursion');--> statement-breakpoint
CREATE TYPE "public"."workspace_kind" AS ENUM('sample', 'visitor', 'school');--> statement-breakpoint
CREATE TABLE "class_session" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"teacher_id" uuid,
	"label" text NOT NULL,
	"core_target_group" boolean NOT NULL,
	"consent_confirmed_at" timestamp with time zone,
	"class_code" text NOT NULL,
	"workshop_mode" boolean DEFAULT false NOT NULL,
	"time_budget" time_budget DEFAULT 'lesson' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "deletion_log" (
	"id" uuid PRIMARY KEY NOT NULL,
	"entity" "deletion_entity" NOT NULL,
	"entity_id" uuid NOT NULL,
	"reason" "deletion_reason" NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group" (
	"id" uuid PRIMARY KEY NOT NULL,
	"class_session_id" uuid NOT NULL,
	"name" text NOT NULL,
	"free_name" boolean DEFAULT false NOT NULL,
	"figure" text,
	"access_token_hash" text,
	"joined_at" timestamp with time zone,
	"access_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "group_event" (
	"id" uuid PRIMARY KEY NOT NULL,
	"group_id" uuid NOT NULL,
	"class_session_id" uuid NOT NULL,
	"type" "event_type" NOT NULL,
	"quest_id" text NOT NULL,
	"place_id" text,
	"station_id" text,
	"task_id" text,
	"payload" jsonb NOT NULL,
	"occurred_at" timestamp with time zone NOT NULL,
	"received_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "image_contribution" (
	"id" uuid PRIMARY KEY NOT NULL,
	"group_id" uuid NOT NULL,
	"class_session_id" uuid NOT NULL,
	"quest_id" text NOT NULL,
	"item_ids" text[] NOT NULL,
	"params" jsonb NOT NULL,
	"content_version" text NOT NULL,
	"graphics_version" integer NOT NULL,
	"renderer_version" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "quest_release" (
	"id" uuid PRIMARY KEY NOT NULL,
	"class_session_id" uuid NOT NULL,
	"quest_id" text NOT NULL,
	"place_id" text NOT NULL,
	"classroom_variant" boolean DEFAULT false NOT NULL,
	"released_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revoked_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "release_decision" (
	"id" uuid PRIMARY KEY NOT NULL,
	"contribution_id" uuid NOT NULL,
	"decision" "release_decision_kind" NOT NULL,
	"teacher_id" uuid,
	"decided_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher" (
	"id" uuid PRIMARY KEY NOT NULL,
	"provider" text NOT NULL,
	"subject" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "teacher_session" (
	"id" text PRIMARY KEY NOT NULL,
	"teacher_id" uuid NOT NULL,
	"workspace_id" uuid NOT NULL,
	"csrf_token_hash" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workshop_feedback" (
	"id" uuid PRIMARY KEY NOT NULL,
	"workspace_id" uuid NOT NULL,
	"quest_id" text NOT NULL,
	"task_id" text NOT NULL,
	"format" text NOT NULL,
	"content_version" text NOT NULL,
	"fun" smallint NOT NULL,
	"difficulty" smallint NOT NULL,
	"understandable" smallint NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"recorded_on" date DEFAULT now() NOT NULL,
	CONSTRAINT "workshop_feedback_fun_range" CHECK ("workshop_feedback"."fun" between 1 and 3),
	CONSTRAINT "workshop_feedback_difficulty_range" CHECK ("workshop_feedback"."difficulty" between 1 and 3),
	CONSTRAINT "workshop_feedback_understandable_range" CHECK ("workshop_feedback"."understandable" between 1 and 3)
);
--> statement-breakpoint
CREATE TABLE "workspace" (
	"id" uuid PRIMARY KEY NOT NULL,
	"kind" "workspace_kind" NOT NULL,
	"read_only" boolean DEFAULT false NOT NULL,
	"owner_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"expires_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_session" ADD CONSTRAINT "class_session_teacher_id_teacher_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group" ADD CONSTRAINT "group_class_session_id_class_session_id_fk" FOREIGN KEY ("class_session_id") REFERENCES "public"."class_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_event" ADD CONSTRAINT "group_event_group_id_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_event" ADD CONSTRAINT "group_event_class_session_id_class_session_id_fk" FOREIGN KEY ("class_session_id") REFERENCES "public"."class_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_contribution" ADD CONSTRAINT "image_contribution_group_id_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "image_contribution" ADD CONSTRAINT "image_contribution_class_session_id_class_session_id_fk" FOREIGN KEY ("class_session_id") REFERENCES "public"."class_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "quest_release" ADD CONSTRAINT "quest_release_class_session_id_class_session_id_fk" FOREIGN KEY ("class_session_id") REFERENCES "public"."class_session"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_decision" ADD CONSTRAINT "release_decision_contribution_id_image_contribution_id_fk" FOREIGN KEY ("contribution_id") REFERENCES "public"."image_contribution"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "release_decision" ADD CONSTRAINT "release_decision_teacher_id_teacher_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_session" ADD CONSTRAINT "teacher_session_teacher_id_teacher_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "teacher_session" ADD CONSTRAINT "teacher_session_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workshop_feedback" ADD CONSTRAINT "workshop_feedback_workspace_id_workspace_id_fk" FOREIGN KEY ("workspace_id") REFERENCES "public"."workspace"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "workspace" ADD CONSTRAINT "workspace_owner_id_teacher_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."teacher"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "class_session_class_code_key" ON "class_session" USING btree ("class_code");--> statement-breakpoint
CREATE INDEX "class_session_workspace_idx" ON "class_session" USING btree ("workspace_id");--> statement-breakpoint
CREATE INDEX "deletion_log_deleted_at_idx" ON "deletion_log" USING btree ("deleted_at");--> statement-breakpoint
CREATE INDEX "group_class_session_idx" ON "group" USING btree ("class_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "group_access_token_hash_key" ON "group" USING btree ("access_token_hash");--> statement-breakpoint
CREATE INDEX "group_event_group_idx" ON "group_event" USING btree ("group_id","occurred_at");--> statement-breakpoint
CREATE INDEX "group_event_session_idx" ON "group_event" USING btree ("class_session_id","occurred_at");--> statement-breakpoint
CREATE INDEX "image_contribution_session_idx" ON "image_contribution" USING btree ("class_session_id");--> statement-breakpoint
CREATE UNIQUE INDEX "quest_release_session_place_key" ON "quest_release" USING btree ("class_session_id","quest_id","place_id");--> statement-breakpoint
CREATE INDEX "release_decision_contribution_idx" ON "release_decision" USING btree ("contribution_id","decided_at");--> statement-breakpoint
CREATE UNIQUE INDEX "teacher_provider_subject_key" ON "teacher" USING btree ("provider","subject");--> statement-breakpoint
CREATE INDEX "teacher_session_expires_idx" ON "teacher_session" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "workshop_feedback_task_idx" ON "workshop_feedback" USING btree ("workspace_id","task_id");