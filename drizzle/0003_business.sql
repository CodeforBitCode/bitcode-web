CREATE TABLE "business_history" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" uuid NOT NULL,
	"status" text NOT NULL,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fee_receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"registration_id" uuid NOT NULL,
	"amount" integer NOT NULL,
	"paid" date NOT NULL,
	"reference" text NOT NULL,
	CONSTRAINT "positive_receipt" CHECK ("fee_receipts"."amount">0)
);
--> statement-breakpoint
CREATE TABLE "course_registrations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"student_id" uuid NOT NULL,
	"enquiry_id" uuid,
	"course" text NOT NULL,
	"level" text NOT NULL,
	"joined" date NOT NULL,
	"expected" date,
	"ended" date,
	"status" text NOT NULL,
	"fees" integer NOT NULL,
	"discount" integer NOT NULL,
	"due" date,
	"notes" text NOT NULL,
	CONSTRAINT "course_registrations_enquiry_id_unique" UNIQUE("enquiry_id"),
	CONSTRAINT "registration_amounts" CHECK ("course_registrations"."fees">="course_registrations"."discount" and "course_registrations"."discount">=0),
	CONSTRAINT "registration_dates" CHECK (("course_registrations"."status"='active' and "course_registrations"."ended" is null) or ("course_registrations"."status" in ('completed','discontinued','inactive') and "course_registrations"."ended" is not null and "course_registrations"."ended">="course_registrations"."joined"))
);
--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "student_name" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "institution" text;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "enquiry_date" date;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "conversion_date" date;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "follow_up" date;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "agreed" integer;--> statement-breakpoint
ALTER TABLE "enquiries" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "email" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "phone" text;--> statement-breakpoint
ALTER TABLE "student_profiles" ADD COLUMN "institution" text;--> statement-breakpoint
ALTER TABLE "fee_receipts" ADD CONSTRAINT "fee_receipts_registration_id_course_registrations_id_fk" FOREIGN KEY ("registration_id") REFERENCES "public"."course_registrations"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_registrations" ADD CONSTRAINT "course_registrations_student_id_student_profiles_id_fk" FOREIGN KEY ("student_id") REFERENCES "public"."student_profiles"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "course_registrations" ADD CONSTRAINT "course_registrations_enquiry_id_enquiries_id_fk" FOREIGN KEY ("enquiry_id") REFERENCES "public"."enquiries"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "business_record_idx" ON "business_history" USING btree ("record_id");--> statement-breakpoint
CREATE UNIQUE INDEX "receipt_reference_unique" ON "fee_receipts" USING btree ("registration_id",lower("reference"));--> statement-breakpoint
CREATE UNIQUE INDEX "registration_unique" ON "course_registrations" USING btree ("student_id",lower("course"),lower("level"),"joined");--> statement-breakpoint
CREATE UNIQUE INDEX "registration_active_unique" ON "course_registrations" USING btree ("student_id",lower("course"),lower("level")) WHERE "course_registrations"."status"='active';--> statement-breakpoint
CREATE UNIQUE INDEX "student_contact_unique" ON "student_profiles" USING btree (lower(trim("full_name")),lower("email"));--> statement-breakpoint
CREATE FUNCTION track_business_status() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP='INSERT' OR OLD.status IS DISTINCT FROM NEW.status THEN
    INSERT INTO business_history(record_id,status) VALUES(NEW.id,NEW.status::text);
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER lead_history AFTER INSERT OR UPDATE OF status ON enquiries
FOR EACH ROW EXECUTE FUNCTION track_business_status();
--> statement-breakpoint
CREATE TRIGGER course_history AFTER INSERT OR UPDATE OF status ON course_registrations
FOR EACH ROW EXECUTE FUNCTION track_business_status();
--> statement-breakpoint
CREATE FUNCTION lead_conversion() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.status='converted' THEN
    NEW.conversion_date := coalesce(NEW.conversion_date,(now() at time zone 'Asia/Kolkata')::date);
  ELSE
    IF TG_OP='UPDATE' AND OLD.status='converted' AND EXISTS(SELECT 1 FROM course_registrations WHERE enquiry_id=NEW.id) THEN
      RAISE EXCEPTION 'Enrolled leads must remain converted';
    END IF;
    NEW.conversion_date := null;
  END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER conversion_date BEFORE INSERT OR UPDATE OF status ON enquiries
FOR EACH ROW EXECUTE FUNCTION lead_conversion();
