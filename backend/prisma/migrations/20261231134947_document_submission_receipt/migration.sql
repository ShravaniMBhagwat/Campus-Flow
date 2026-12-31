-- CreateTable
CREATE TABLE "DocumentSubmission" (
    "id" SERIAL NOT NULL,
    "journeyId" INTEGER NOT NULL,
    "categoryId" INTEGER,
    "categoryName" TEXT,
    "submittedById" INTEGER NOT NULL,
    "submittedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "DocumentSubmission_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "DocumentSubmissionItem" (
    "id" SERIAL NOT NULL,
    "submissionId" INTEGER NOT NULL,
    "documentItemId" INTEGER NOT NULL,
    "documentName" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL,
    "submitted" BOOLEAN NOT NULL,
    "copyType" TEXT,

    CONSTRAINT "DocumentSubmissionItem_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "DocumentSubmission_journeyId_key" ON "DocumentSubmission"("journeyId");

-- CreateIndex
CREATE INDEX "DocumentSubmission_submittedById_idx" ON "DocumentSubmission"("submittedById");

-- CreateIndex
CREATE INDEX "DocumentSubmission_categoryId_idx" ON "DocumentSubmission"("categoryId");

-- CreateIndex
CREATE INDEX "DocumentSubmissionItem_documentItemId_idx" ON "DocumentSubmissionItem"("documentItemId");

-- CreateIndex
CREATE UNIQUE INDEX "DocumentSubmissionItem_submissionId_documentItemId_key" ON "DocumentSubmissionItem"("submissionId", "documentItemId");

-- AddForeignKey
ALTER TABLE "DocumentSubmission" ADD CONSTRAINT "DocumentSubmission_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "Journey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentSubmission" ADD CONSTRAINT "DocumentSubmission_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AdmissionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentSubmission" ADD CONSTRAINT "DocumentSubmission_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentSubmissionItem" ADD CONSTRAINT "DocumentSubmissionItem_submissionId_fkey" FOREIGN KEY ("submissionId") REFERENCES "DocumentSubmission"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "DocumentSubmissionItem" ADD CONSTRAINT "DocumentSubmissionItem_documentItemId_fkey" FOREIGN KEY ("documentItemId") REFERENCES "DocumentItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
