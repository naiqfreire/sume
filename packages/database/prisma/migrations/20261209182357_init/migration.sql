-- Enable PostGIS before any spatial columns are introduced.
CREATE EXTENSION IF NOT EXISTS postgis;

-- CreateTable
CREATE TABLE "app_metadata" (
    "id" UUID NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "app_metadata_pkey" PRIMARY KEY ("id")
);
