-- CreateEnum
CREATE TYPE "DocumentKind" AS ENUM ('ADMISSION', 'SCHOLARSHIP');

-- CreateTable
CREATE TABLE "DocumentItem" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "kind" "DocumentKind" NOT NULL,
    "appliesToAll" BOOLEAN NOT NULL DEFAULT false,
    "isConditional" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,
    "sortOrder" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "DocumentItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CategoryDocument" (
    "categoryId" INTEGER NOT NULL,
    "documentId" INTEGER NOT NULL,
    "isConditionalOverride" BOOLEAN,
    "noteOverride" TEXT,

    CONSTRAINT "CategoryDocument_pkey" PRIMARY KEY ("categoryId","documentId")
);

-- CreateIndex
CREATE INDEX "DocumentItem_kind_isActive_sortOrder_idx" ON "DocumentItem"("kind", "isActive", "sortOrder");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentItem_name_kind_key" ON "DocumentItem"("name", "kind");

-- CreateIndex
CREATE INDEX "CategoryDocument_documentId_idx" ON "CategoryDocument"("documentId");

-- AddForeignKey
ALTER TABLE "CategoryDocument" ADD CONSTRAINT "CategoryDocument_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AdmissionCategory"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CategoryDocument" ADD CONSTRAINT "CategoryDocument_documentId_fkey" FOREIGN KEY ("documentId") REFERENCES "DocumentItem"("id") ON DELETE CASCADE ON UPDATE CASCADE;
