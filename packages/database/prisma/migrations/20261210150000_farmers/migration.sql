-- CreateTable
CREATE TABLE "farmers" (
    "id" UUID NOT NULL,
    "full_name" TEXT NOT NULL,
    "tax_id" TEXT NOT NULL,
    "contact" TEXT NOT NULL,
    "property_name" TEXT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "farmers_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "farmers_tax_id_key" ON "farmers"("tax_id");
