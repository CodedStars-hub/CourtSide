CREATE TABLE "corrections" (
	"user_id" bigint NOT NULL,
	"card_id" text NOT NULL,
	"item_updated_at" text NOT NULL,
	CONSTRAINT "corrections_user_id_card_id_pk" PRIMARY KEY("user_id","card_id")
);
--> statement-breakpoint
CREATE TABLE "follow_ups" (
	"user_id" bigint NOT NULL,
	"item_id" text NOT NULL,
	"position" integer NOT NULL,
	"sent_count" integer NOT NULL,
	CONSTRAINT "follow_ups_user_id_item_id_pk" PRIMARY KEY("user_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "program_choices" (
	"user_id" bigint NOT NULL,
	"program_id" text NOT NULL,
	"item_id" text NOT NULL,
	"choice" text NOT NULL,
	CONSTRAINT "program_choices_user_id_program_id_item_id_pk" PRIMARY KEY("user_id","program_id","item_id")
);
--> statement-breakpoint
CREATE TABLE "saved_views" (
	"user_id" bigint NOT NULL,
	"position" integer NOT NULL,
	"name" text NOT NULL,
	"query" text NOT NULL,
	CONSTRAINT "saved_views_user_id_position_pk" PRIMARY KEY("user_id","position")
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"user_id" bigint PRIMARY KEY NOT NULL,
	"last_visit_at" text,
	"tour_done" boolean NOT NULL,
	"follow_up_days" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "snoozes" (
	"user_id" bigint NOT NULL,
	"card_id" text NOT NULL,
	"until" text,
	"until_change_since" text,
	CONSTRAINT "snoozes_user_id_card_id_pk" PRIMARY KEY("user_id","card_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" bigint PRIMARY KEY NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"revision" text NOT NULL
);
--> statement-breakpoint
ALTER TABLE "corrections" ADD CONSTRAINT "corrections_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "follow_ups" ADD CONSTRAINT "follow_ups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "program_choices" ADD CONSTRAINT "program_choices_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_views" ADD CONSTRAINT "saved_views_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "snoozes" ADD CONSTRAINT "snoozes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;