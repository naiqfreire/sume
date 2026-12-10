-- CreateEnum
CREATE TYPE "SampleStatus" AS ENUM ('PENDING_VALIDATION', 'APPROVED', 'REJECTED');

-- CreateTable
CREATE TABLE "soil_samples" (
    "id" UUID NOT NULL,
    "client_sample_id" TEXT NOT NULL,
    "ph" DOUBLE PRECISION NOT NULL,
    "aluminum" DOUBLE PRECISION NOT NULL,
    "calcium" DOUBLE PRECISION NOT NULL,
    "magnesium" DOUBLE PRECISION NOT NULL,
    "potassium" DOUBLE PRECISION NOT NULL,
    "phosphorus" DOUBLE PRECISION NOT NULL,
    "latitude" DOUBLE PRECISION NOT NULL,
    "longitude" DOUBLE PRECISION NOT NULL,
    "h3_index" TEXT NOT NULL,
    "status" "SampleStatus" NOT NULL DEFAULT 'PENDING_VALIDATION',
    "collected_at" TIMESTAMP(3) NOT NULL,
    "reviewed_at" TIMESTAMP(3),
    "reviewer_note" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "soil_samples_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "soil_samples_client_sample_id_key" ON "soil_samples"("client_sample_id");

-- CreateIndex
CREATE INDEX "soil_samples_h3_index_status_idx" ON "soil_samples"("h3_index", "status");

-- CreateIndex
CREATE INDEX "soil_samples_collected_at_idx" ON "soil_samples"("collected_at");
