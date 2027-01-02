CREATE TABLE "operator_audit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"operation" text NOT NULL,
	"ticket" text NOT NULL,
	"actor" text DEFAULT session_user NOT NULL,
	"occurred_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "password_alerts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"email" varchar(320) NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"due_at" timestamp with time zone DEFAULT now() NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "password_alerts_attempts" CHECK ("password_alerts"."attempts" between 0 and 4)
);
--> statement-breakpoint
CREATE TABLE "staff_mailboxes" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"email" varchar(320) NOT NULL,
	"verified_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "password_alerts" ADD CONSTRAINT "password_alerts_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "staff_mailboxes" ADD CONSTRAINT "staff_mailboxes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "password_alerts_due_idx" ON "password_alerts" USING btree ("due_at");--> statement-breakpoint
CREATE UNIQUE INDEX "users_normalized_email_unique" ON "users" USING btree (lower(btrim("email")));--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_email_trimmed" CHECK ("users"."email" = btrim("users"."email"));