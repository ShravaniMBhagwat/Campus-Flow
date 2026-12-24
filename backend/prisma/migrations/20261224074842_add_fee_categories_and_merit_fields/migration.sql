-- AlterEnum
ALTER TYPE "ActivityAction" ADD VALUE 'FEE_CATEGORY_CHANGED';

-- AlterTable
ALTER TABLE "AdmittedStudent" ADD COLUMN     "admissionCategory" TEXT,
ADD COLUMN     "deptCode" TEXT,
ADD COLUMN     "gender" TEXT,
ADD COLUMN     "meritNo" INTEGER,
ADD COLUMN     "meritPercent" DECIMAL(6,2),
ADD COLUMN     "technical" TEXT;

-- AlterTable
ALTER TABLE "Journey" ADD COLUMN     "feeCategoryId" INTEGER;

-- CreateTable
CREATE TABLE "FeeCategory" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "academicYear" TEXT NOT NULL,
    "tuitionFee" INTEGER NOT NULL,
    "developmentFee" INTEGER NOT NULL,
    "otherFee" INTEGER NOT NULL,
    "insuranceFee" INTEGER NOT NULL DEFAULT 237,
    "note" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "FeeCategory_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "FeeCategory_code_key" ON "FeeCategory"("code");

-- CreateIndex
CREATE UNIQUE INDEX "FeeCategory_name_key" ON "FeeCategory"("name");

-- CreateIndex
CREATE INDEX "FeeCategory_isActive_sortOrder_idx" ON "FeeCategory"("isActive", "sortOrder");

-- CreateIndex
CREATE INDEX "Journey_feeCategoryId_idx" ON "Journey"("feeCategoryId");

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_feeCategoryId_fkey" FOREIGN KEY ("feeCategoryId") REFERENCES "FeeCategory"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
