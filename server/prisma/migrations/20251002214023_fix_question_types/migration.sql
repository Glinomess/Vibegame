/*
  Warnings:

  - You are about to drop the column `updatedAt` on the `MediaAsset` table. All the data in the column will be lost.
  - Changed the type of `type` on the `MediaAsset` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `type` on the `Question` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.
  - Changed the type of `locale` on the `Question` table. No cast exists, the column would be dropped and recreated, which cannot be done if there is data, since the column is required.

*/
-- CreateEnum
CREATE TYPE "public"."QuestionStatus" AS ENUM ('DRAFT', 'APPROVED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "public"."PackStatus" AS ENUM ('DRAFT', 'VALIDATING', 'APPROVED', 'REJECTED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "public"."ValidationType" AS ENUM ('DUPLICATE_CHECK', 'ASSET_VALIDATION', 'LOCALE_VALIDATION', 'STRUCTURE_VALIDATION', 'CONTENT_VALIDATION', 'SECURITY_CHECK', 'PERFORMANCE_CHECK');

-- CreateEnum
CREATE TYPE "public"."ValidationStatus" AS ENUM ('PENDING', 'RUNNING', 'PASSED', 'FAILED', 'WARNING');

-- AlterTable
ALTER TABLE "public"."MediaAsset" DROP COLUMN "updatedAt",
ADD COLUMN     "codec" TEXT,
ADD COLUMN     "durationMs" INTEGER,
ADD COLUMN     "height" INTEGER,
ADD COLUMN     "locale" TEXT,
ADD COLUMN     "width" INTEGER,
DROP COLUMN "type",
ADD COLUMN     "type" TEXT NOT NULL,
ALTER COLUMN "meta" DROP NOT NULL;

-- AlterTable
ALTER TABLE "public"."Question" ADD COLUMN     "moderatedAt" TIMESTAMP(3),
ADD COLUMN     "moderatedBy" TEXT,
ADD COLUMN     "packCatalogId" TEXT,
ADD COLUMN     "packId" TEXT,
ADD COLUMN     "qaIssues" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "status" "public"."QuestionStatus" NOT NULL DEFAULT 'DRAFT',
ALTER COLUMN "category" DROP NOT NULL,
ALTER COLUMN "difficulty" DROP NOT NULL,
ALTER COLUMN "difficulty" DROP DEFAULT,
ALTER COLUMN "tags" SET NOT NULL,
ALTER COLUMN "tags" SET DATA TYPE TEXT;

-- Add new columns with temporary names
ALTER TABLE "public"."Question" ADD COLUMN "type_new" TEXT;
ALTER TABLE "public"."Question" ADD COLUMN "locale_new" TEXT;

-- Copy data from old columns to new ones
UPDATE "public"."Question" SET "type_new" = "type"::TEXT;
UPDATE "public"."Question" SET "locale_new" = "locale"::TEXT;

-- Drop old columns
ALTER TABLE "public"."Question" DROP COLUMN "type";
ALTER TABLE "public"."Question" DROP COLUMN "locale";

-- Rename new columns to final names
ALTER TABLE "public"."Question" RENAME COLUMN "type_new" TO "type";
ALTER TABLE "public"."Question" RENAME COLUMN "locale_new" TO "locale";

-- Set NOT NULL constraints
ALTER TABLE "public"."Question" ALTER COLUMN "type" SET NOT NULL;
ALTER TABLE "public"."Question" ALTER COLUMN "locale" SET NOT NULL;

-- DropEnum
DROP TYPE "public"."MediaType";

-- CreateTable
CREATE TABLE "public"."Pack" (
    "id" TEXT NOT NULL,
    "titleRu" TEXT,
    "titleEn" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "rounds" JSONB NOT NULL,
    "locale" TEXT,
    "categories" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',

    CONSTRAINT "Pack_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PackCatalog" (
    "id" TEXT NOT NULL,
    "packId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "version" TEXT NOT NULL DEFAULT '1.0.0',
    "locale" "public"."Locale" NOT NULL,
    "category" TEXT NOT NULL,
    "difficulty" INTEGER NOT NULL DEFAULT 0,
    "tags" TEXT[],
    "status" "public"."PackStatus" NOT NULL DEFAULT 'DRAFT',
    "metadata" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PackCatalog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PackValidation" (
    "id" TEXT NOT NULL,
    "packId" TEXT NOT NULL,
    "type" "public"."ValidationType" NOT NULL,
    "status" "public"."ValidationStatus" NOT NULL,
    "issues" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "score" INTEGER,
    "details" JSONB,
    "validatedBy" TEXT,
    "validatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackValidation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "public"."PackMetrics" (
    "id" TEXT NOT NULL,
    "period" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL,
    "totalPacks" INTEGER NOT NULL DEFAULT 0,
    "validatedPacks" INTEGER NOT NULL DEFAULT 0,
    "criticalErrors" INTEGER NOT NULL DEFAULT 0,
    "warnings" INTEGER NOT NULL DEFAULT 0,
    "avgValidationTime" DOUBLE PRECISION,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PackMetrics_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "PackCatalog_packId_key" ON "public"."PackCatalog"("packId");

-- CreateIndex
CREATE INDEX "PackCatalog_packId_idx" ON "public"."PackCatalog"("packId");

-- CreateIndex
CREATE INDEX "PackCatalog_locale_idx" ON "public"."PackCatalog"("locale");

-- CreateIndex
CREATE INDEX "PackCatalog_category_idx" ON "public"."PackCatalog"("category");

-- CreateIndex
CREATE INDEX "PackCatalog_status_idx" ON "public"."PackCatalog"("status");

-- CreateIndex
CREATE INDEX "PackCatalog_createdAt_idx" ON "public"."PackCatalog"("createdAt");

-- CreateIndex
CREATE INDEX "PackValidation_packId_idx" ON "public"."PackValidation"("packId");

-- CreateIndex
CREATE INDEX "PackValidation_type_idx" ON "public"."PackValidation"("type");

-- CreateIndex
CREATE INDEX "PackValidation_status_idx" ON "public"."PackValidation"("status");

-- CreateIndex
CREATE INDEX "PackValidation_validatedAt_idx" ON "public"."PackValidation"("validatedAt");

-- CreateIndex
CREATE INDEX "PackMetrics_period_idx" ON "public"."PackMetrics"("period");

-- CreateIndex
CREATE INDEX "PackMetrics_date_idx" ON "public"."PackMetrics"("date");

-- CreateIndex
CREATE UNIQUE INDEX "PackMetrics_period_date_key" ON "public"."PackMetrics"("period", "date");

-- AddForeignKey
ALTER TABLE "public"."Question" ADD CONSTRAINT "Question_packId_fkey" FOREIGN KEY ("packId") REFERENCES "public"."Pack"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."Question" ADD CONSTRAINT "Question_packCatalogId_fkey" FOREIGN KEY ("packCatalogId") REFERENCES "public"."PackCatalog"("packId") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "public"."PackValidation" ADD CONSTRAINT "PackValidation_packId_fkey" FOREIGN KEY ("packId") REFERENCES "public"."PackCatalog"("id") ON DELETE CASCADE ON UPDATE CASCADE;
