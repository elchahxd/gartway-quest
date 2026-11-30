CREATE TYPE "public"."competence_level" AS ENUM('insight', 'knowledge', 'application', 'judgement', 'creation');--> statement-breakpoint
CREATE TABLE "group_assessment" (
	"id" uuid PRIMARY KEY NOT NULL,
	"group_id" uuid NOT NULL,
	"task_id" text NOT NULL,
	"level" "competence_level" NOT NULL,
	"teacher_id" uuid,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "group_assessment" ADD CONSTRAINT "group_assessment_group_id_group_id_fk" FOREIGN KEY ("group_id") REFERENCES "public"."group"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "group_assessment" ADD CONSTRAINT "group_assessment_teacher_id_teacher_id_fk" FOREIGN KEY ("teacher_id") REFERENCES "public"."teacher"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "group_assessment_group_task_key" ON "group_assessment" USING btree ("group_id","task_id");