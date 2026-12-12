-- Map distances. Already present locally, needed on a new database.
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('caregiver', 'coordinator');

-- CreateEnum
CREATE TYPE "ServiceType" AS ENUM ('personal_care', 'companion_care', 'meal_help');

-- CreateEnum
CREATE TYPE "VisitStatus" AS ENUM ('scheduled', 'in_progress', 'late', 'missed', 'done', 'exception');

-- CreateEnum
CREATE TYPE "VisitEventType" AS ENUM ('check_in', 'check_out');

-- CreateEnum
CREATE TYPE "ReasonCode" AS ENUM ('client_elsewhere', 'gps_wrong', 'address_wrong', 'transport_delay', 'previous_visit_ran_over', 'other');

-- CreateEnum
CREATE TYPE "ExceptionType" AS ENUM ('outside_fence', 'late_check_in', 'weak_gps', 'missing_check_out');

-- CreateEnum
CREATE TYPE "ExceptionStatus" AS ENUM ('open', 'resolved');

-- CreateEnum
CREATE TYPE "NoteStatus" AS ENUM ('draft', 'confirmed');

-- CreateEnum
CREATE TYPE "ConcernType" AS ENUM ('pain', 'fall', 'confusion', 'eating_less', 'other');

-- CreateEnum
CREATE TYPE "ConcernStatus" AS ENUM ('open', 'acknowledged');

-- CreateTable
CREATE TABLE "agencies" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "time_zone" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agencies_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "caregiver_id" UUID,
    "app_language" TEXT NOT NULL DEFAULT 'en',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "clients" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "fence_radius_m" INTEGER NOT NULL DEFAULT 150,
    "service_types" "ServiceType"[],
    "care_tasks" JSONB NOT NULL,
    "good_to_know" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "clients_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "caregivers" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "preferred_language" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "caregivers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visits" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "client_id" UUID NOT NULL,
    "caregiver_id" UUID NOT NULL,
    "service_type" "ServiceType" NOT NULL,
    "scheduled_start" TIMESTAMPTZ(3) NOT NULL,
    "scheduled_end" TIMESTAMPTZ(3) NOT NULL,
    "status" "VisitStatus" NOT NULL DEFAULT 'scheduled',
    "checked_in_at" TIMESTAMPTZ(3),
    "checked_out_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "visits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_events" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "visit_id" UUID NOT NULL,
    "type" "VisitEventType" NOT NULL,
    "lat" DOUBLE PRECISION NOT NULL,
    "lng" DOUBLE PRECISION NOT NULL,
    "accuracy_m" DOUBLE PRECISION NOT NULL,
    "distance_m" DOUBLE PRECISION NOT NULL,
    "inside_fence" BOOLEAN NOT NULL,
    "device_time" TIMESTAMPTZ(3) NOT NULL,
    "server_time" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason_code" "ReasonCode",
    "reason_comment" TEXT,

    CONSTRAINT "visit_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "visit_tasks" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "visit_id" UUID NOT NULL,
    "task_key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "done" BOOLEAN NOT NULL DEFAULT false,
    "done_at" TIMESTAMPTZ(3),

    CONSTRAINT "visit_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "exceptions" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "visit_id" UUID NOT NULL,
    "type" "ExceptionType" NOT NULL,
    "status" "ExceptionStatus" NOT NULL DEFAULT 'open',
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resolved_by" UUID,
    "resolved_at" TIMESTAMPTZ(3),
    "resolution_note" TEXT,

    CONSTRAINT "exceptions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "care_notes" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "visit_id" UUID NOT NULL,
    "audio_key" TEXT,
    "language" TEXT NOT NULL,
    "transcript" TEXT,
    "fields" JSONB,
    "english_note" TEXT,
    "local_note" TEXT,
    "change_in_condition" BOOLEAN NOT NULL DEFAULT false,
    "model" TEXT,
    "status" "NoteStatus" NOT NULL DEFAULT 'draft',
    "confirmed_by" UUID,
    "confirmed_at" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "care_notes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "concerns" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "visit_id" UUID NOT NULL,
    "note_id" UUID NOT NULL,
    "type" "ConcernType" NOT NULL,
    "summary" TEXT NOT NULL,
    "quote" TEXT NOT NULL,
    "status" "ConcernStatus" NOT NULL DEFAULT 'open',
    "acknowledged_by" UUID,
    "acknowledged_at" TIMESTAMPTZ(3),
    "follow_up" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "concerns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" UUID NOT NULL,
    "agency_id" UUID NOT NULL,
    "entity" TEXT NOT NULL,
    "entity_id" UUID NOT NULL,
    "action" TEXT NOT NULL,
    "before" JSONB,
    "after" JSONB,
    "actor_id" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "users_agency_id_id_key" ON "users"("agency_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "users_agency_id_caregiver_id_key" ON "users"("agency_id", "caregiver_id");

-- CreateIndex
CREATE UNIQUE INDEX "clients_agency_id_id_key" ON "clients"("agency_id", "id");

-- CreateIndex
CREATE UNIQUE INDEX "caregivers_agency_id_id_key" ON "caregivers"("agency_id", "id");

-- CreateIndex
CREATE INDEX "visits_agency_id_scheduled_start_idx" ON "visits"("agency_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "visits_agency_id_caregiver_id_scheduled_start_idx" ON "visits"("agency_id", "caregiver_id", "scheduled_start");

-- CreateIndex
CREATE INDEX "visits_agency_id_client_id_idx" ON "visits"("agency_id", "client_id");

-- CreateIndex
CREATE INDEX "visits_status_scheduled_start_idx" ON "visits"("status", "scheduled_start");

-- CreateIndex
CREATE UNIQUE INDEX "visits_agency_id_id_key" ON "visits"("agency_id", "id");

-- CreateIndex
CREATE INDEX "visit_events_agency_id_visit_id_idx" ON "visit_events"("agency_id", "visit_id");

-- CreateIndex
CREATE UNIQUE INDEX "visit_events_visit_id_type_key" ON "visit_events"("visit_id", "type");

-- CreateIndex
CREATE INDEX "visit_tasks_agency_id_visit_id_idx" ON "visit_tasks"("agency_id", "visit_id");

-- CreateIndex
CREATE UNIQUE INDEX "visit_tasks_visit_id_task_key_key" ON "visit_tasks"("visit_id", "task_key");

-- CreateIndex
CREATE INDEX "exceptions_agency_id_status_created_at_idx" ON "exceptions"("agency_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "exceptions_agency_id_visit_id_idx" ON "exceptions"("agency_id", "visit_id");

-- CreateIndex
CREATE INDEX "care_notes_agency_id_visit_id_idx" ON "care_notes"("agency_id", "visit_id");

-- CreateIndex
CREATE UNIQUE INDEX "care_notes_agency_id_id_key" ON "care_notes"("agency_id", "id");

-- CreateIndex
CREATE INDEX "concerns_agency_id_status_created_at_idx" ON "concerns"("agency_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "concerns_agency_id_visit_id_idx" ON "concerns"("agency_id", "visit_id");

-- CreateIndex
CREATE INDEX "audit_log_agency_id_entity_entity_id_created_at_idx" ON "audit_log"("agency_id", "entity", "entity_id", "created_at");

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "users" ADD CONSTRAINT "users_agency_id_caregiver_id_fkey" FOREIGN KEY ("agency_id", "caregiver_id") REFERENCES "caregivers"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "clients" ADD CONSTRAINT "clients_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "caregivers" ADD CONSTRAINT "caregivers_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_agency_id_client_id_fkey" FOREIGN KEY ("agency_id", "client_id") REFERENCES "clients"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visits" ADD CONSTRAINT "visits_agency_id_caregiver_id_fkey" FOREIGN KEY ("agency_id", "caregiver_id") REFERENCES "caregivers"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_events" ADD CONSTRAINT "visit_events_agency_id_visit_id_fkey" FOREIGN KEY ("agency_id", "visit_id") REFERENCES "visits"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "visit_tasks" ADD CONSTRAINT "visit_tasks_agency_id_visit_id_fkey" FOREIGN KEY ("agency_id", "visit_id") REFERENCES "visits"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exceptions" ADD CONSTRAINT "exceptions_agency_id_visit_id_fkey" FOREIGN KEY ("agency_id", "visit_id") REFERENCES "visits"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "exceptions" ADD CONSTRAINT "exceptions_agency_id_resolved_by_fkey" FOREIGN KEY ("agency_id", "resolved_by") REFERENCES "users"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_notes" ADD CONSTRAINT "care_notes_agency_id_visit_id_fkey" FOREIGN KEY ("agency_id", "visit_id") REFERENCES "visits"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "care_notes" ADD CONSTRAINT "care_notes_agency_id_confirmed_by_fkey" FOREIGN KEY ("agency_id", "confirmed_by") REFERENCES "users"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_agency_id_visit_id_fkey" FOREIGN KEY ("agency_id", "visit_id") REFERENCES "visits"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_agency_id_note_id_fkey" FOREIGN KEY ("agency_id", "note_id") REFERENCES "care_notes"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "concerns" ADD CONSTRAINT "concerns_agency_id_acknowledged_by_fkey" FOREIGN KEY ("agency_id", "acknowledged_by") REFERENCES "users"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_agency_id_fkey" FOREIGN KEY ("agency_id") REFERENCES "agencies"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_agency_id_actor_id_fkey" FOREIGN KEY ("agency_id", "actor_id") REFERENCES "users"("agency_id", "id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules the database enforces itself (not covered by schema.prisma)

ALTER TABLE "users"
  ADD CONSTRAINT "users_email_lower_case" CHECK ("email" = lower("email")),
  ADD CONSTRAINT "users_app_language" CHECK ("app_language" IN ('en', 'ta', 'hi')),
  ADD CONSTRAINT "users_caregiver_role" CHECK (("role" = 'caregiver') = ("caregiver_id" IS NOT NULL));

ALTER TABLE "caregivers"
  ADD CONSTRAINT "caregivers_language" CHECK ("preferred_language" IN ('ta-IN', 'hi-IN', 'es-US', 'tl-PH', 'en-US'));

ALTER TABLE "care_notes"
  ADD CONSTRAINT "care_notes_language" CHECK ("language" IN ('ta-IN', 'hi-IN', 'es-US', 'tl-PH', 'en-US')),
  ADD CONSTRAINT "care_notes_confirmed" CHECK (("status" = 'confirmed') = ("confirmed_at" IS NOT NULL AND "confirmed_by" IS NOT NULL));

ALTER TABLE "clients"
  ADD CONSTRAINT "clients_position" CHECK ("lat" BETWEEN -90 AND 90 AND "lng" BETWEEN -180 AND 180),
  ADD CONSTRAINT "clients_fence" CHECK ("fence_radius_m" > 0);

ALTER TABLE "visit_events"
  ADD CONSTRAINT "visit_events_position" CHECK ("lat" BETWEEN -90 AND 90 AND "lng" BETWEEN -180 AND 180),
  ADD CONSTRAINT "visit_events_distances" CHECK ("accuracy_m" >= 0 AND "distance_m" >= 0);

ALTER TABLE "visits"
  ADD CONSTRAINT "visits_planned_times" CHECK ("scheduled_end" > "scheduled_start"),
  ADD CONSTRAINT "visits_actual_times" CHECK (
    "checked_out_at" IS NULL OR ("checked_in_at" IS NOT NULL AND "checked_out_at" > "checked_in_at")
  );

ALTER TABLE "visit_tasks"
  ADD CONSTRAINT "visit_tasks_done" CHECK ("done" = ("done_at" IS NOT NULL));

ALTER TABLE "exceptions"
  ADD CONSTRAINT "exceptions_resolved" CHECK (
    ("status" = 'resolved') = ("resolved_at" IS NOT NULL AND "resolved_by" IS NOT NULL AND "resolution_note" IS NOT NULL)
  );

ALTER TABLE "concerns"
  ADD CONSTRAINT "concerns_acknowledged" CHECK (
    ("status" = 'acknowledged') = ("acknowledged_at" IS NOT NULL AND "acknowledged_by" IS NOT NULL)
  );

-- A visit can have only one open problem of each kind.
CREATE UNIQUE INDEX "exceptions_one_open_per_type" ON "exceptions" ("visit_id", "type") WHERE "status" = 'open';

-- The history can be added to, but never changed or deleted.
CREATE FUNCTION "audit_log_is_append_only"() RETURNS trigger AS $$
BEGIN
  RAISE EXCEPTION 'audit_log rows cannot be changed or deleted';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "audit_log_append_only" BEFORE UPDATE OR DELETE ON "audit_log"
  FOR EACH ROW EXECUTE FUNCTION "audit_log_is_append_only"();
