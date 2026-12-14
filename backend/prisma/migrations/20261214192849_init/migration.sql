-- CreateEnum
CREATE TYPE "Role" AS ENUM ('ADMIN', 'STAFF');

-- CreateEnum
CREATE TYPE "JourneyStatus" AS ENUM ('IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "JourneyStageStatus" AS ENUM ('LOCKED', 'PENDING', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ActivityAction" AS ENUM ('STAGE_COMPLETED', 'STAGE_RESET', 'CATEGORY_CHANGED');

-- CreateTable
CREATE TABLE "Department" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "coordinatorPhone" TEXT,

    CONSTRAINT "Department_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Stage" (
    "id" SERIAL NOT NULL,
    "order" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "defaultLocation" TEXT,
    "instructions" TEXT,
    "isDepartmentSpecific" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "Stage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StageLocation" (
    "id" SERIAL NOT NULL,
    "stageId" INTEGER NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "StageLocation_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "User" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "role" "Role" NOT NULL,
    "departmentId" INTEGER,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "StaffStage" (
    "userId" INTEGER NOT NULL,
    "stageId" INTEGER NOT NULL,

    CONSTRAINT "StaffStage_pkey" PRIMARY KEY ("userId","stageId")
);

-- CreateTable
CREATE TABLE "AdmissionCategory" (
    "id" SERIAL NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "AdmissionCategory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AdmittedStudent" (
    "id" SERIAL NOT NULL,
    "capNumber" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "course" TEXT NOT NULL,
    "departmentId" INTEGER NOT NULL,
    "categoryId" INTEGER,
    "admissionRound" TEXT NOT NULL,
    "mobile" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "failedVerifyCount" INTEGER NOT NULL DEFAULT 0,
    "lockedUntil" TIMESTAMPTZ,
    "importedAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "AdmittedStudent_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Journey" (
    "id" SERIAL NOT NULL,
    "trackingId" TEXT NOT NULL,
    "admittedStudentId" INTEGER NOT NULL,
    "categoryId" INTEGER,
    "status" "JourneyStatus" NOT NULL DEFAULT 'IN_PROGRESS',
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "Journey_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "JourneyStage" (
    "id" SERIAL NOT NULL,
    "journeyId" INTEGER NOT NULL,
    "stageId" INTEGER NOT NULL,
    "status" "JourneyStageStatus" NOT NULL DEFAULT 'LOCKED',
    "completedById" INTEGER,
    "completedAt" TIMESTAMPTZ,

    CONSTRAINT "JourneyStage_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ActivityLog" (
    "id" SERIAL NOT NULL,
    "journeyId" INTEGER NOT NULL,
    "stageId" INTEGER,
    "action" "ActivityAction" NOT NULL,
    "previousValue" TEXT,
    "newValue" TEXT NOT NULL,
    "reason" TEXT,
    "performedById" INTEGER NOT NULL,
    "createdAt" TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ActivityLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Setting" (
    "id" SERIAL NOT NULL,
    "key" TEXT NOT NULL,
    "value" TEXT NOT NULL,

    CONSTRAINT "Setting_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Department_name_key" ON "Department"("name");

-- CreateIndex
CREATE UNIQUE INDEX "Department_code_key" ON "Department"("code");

-- CreateIndex
CREATE UNIQUE INDEX "Stage_order_key" ON "Stage"("order");

-- CreateIndex
CREATE INDEX "StageLocation_departmentId_idx" ON "StageLocation"("departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "StageLocation_stageId_departmentId_key" ON "StageLocation"("stageId", "departmentId");

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "User_departmentId_idx" ON "User"("departmentId");

-- CreateIndex
CREATE INDEX "User_role_idx" ON "User"("role");

-- CreateIndex
CREATE INDEX "StaffStage_stageId_idx" ON "StaffStage"("stageId");

-- CreateIndex
CREATE UNIQUE INDEX "AdmissionCategory_name_key" ON "AdmissionCategory"("name");

-- CreateIndex
CREATE UNIQUE INDEX "AdmittedStudent_capNumber_key" ON "AdmittedStudent"("capNumber");

-- CreateIndex
CREATE INDEX "AdmittedStudent_departmentId_idx" ON "AdmittedStudent"("departmentId");

-- CreateIndex
CREATE INDEX "AdmittedStudent_categoryId_idx" ON "AdmittedStudent"("categoryId");

-- CreateIndex
CREATE UNIQUE INDEX "Journey_trackingId_key" ON "Journey"("trackingId");

-- CreateIndex
CREATE UNIQUE INDEX "Journey_admittedStudentId_key" ON "Journey"("admittedStudentId");

-- CreateIndex
CREATE INDEX "Journey_categoryId_idx" ON "Journey"("categoryId");

-- CreateIndex
CREATE INDEX "Journey_status_idx" ON "Journey"("status");

-- CreateIndex
CREATE INDEX "JourneyStage_stageId_idx" ON "JourneyStage"("stageId");

-- CreateIndex
CREATE INDEX "JourneyStage_completedById_idx" ON "JourneyStage"("completedById");

-- CreateIndex
CREATE INDEX "JourneyStage_status_idx" ON "JourneyStage"("status");

-- CreateIndex
CREATE UNIQUE INDEX "JourneyStage_journeyId_stageId_key" ON "JourneyStage"("journeyId", "stageId");

-- CreateIndex
CREATE INDEX "ActivityLog_journeyId_createdAt_idx" ON "ActivityLog"("journeyId", "createdAt");

-- CreateIndex
CREATE INDEX "ActivityLog_stageId_idx" ON "ActivityLog"("stageId");

-- CreateIndex
CREATE INDEX "ActivityLog_performedById_idx" ON "ActivityLog"("performedById");

-- CreateIndex
CREATE UNIQUE INDEX "Setting_key_key" ON "Setting"("key");

-- AddForeignKey
ALTER TABLE "StageLocation" ADD CONSTRAINT "StageLocation_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StageLocation" ADD CONSTRAINT "StageLocation_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "User" ADD CONSTRAINT "User_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffStage" ADD CONSTRAINT "StaffStage_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "StaffStage" ADD CONSTRAINT "StaffStage_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmittedStudent" ADD CONSTRAINT "AdmittedStudent_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES "Department"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AdmittedStudent" ADD CONSTRAINT "AdmittedStudent_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AdmissionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_admittedStudentId_fkey" FOREIGN KEY ("admittedStudentId") REFERENCES "AdmittedStudent"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Journey" ADD CONSTRAINT "Journey_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "AdmissionCategory"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourneyStage" ADD CONSTRAINT "JourneyStage_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "Journey"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourneyStage" ADD CONSTRAINT "JourneyStage_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "JourneyStage" ADD CONSTRAINT "JourneyStage_completedById_fkey" FOREIGN KEY ("completedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_journeyId_fkey" FOREIGN KEY ("journeyId") REFERENCES "Journey"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_stageId_fkey" FOREIGN KEY ("stageId") REFERENCES "Stage"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ActivityLog" ADD CONSTRAINT "ActivityLog_performedById_fkey" FOREIGN KEY ("performedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
