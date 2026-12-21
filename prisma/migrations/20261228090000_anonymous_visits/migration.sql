-- AlterTable
ALTER TABLE "User" ADD COLUMN     "visitId" TEXT;

-- CreateTable
CREATE TABLE "DailyVisit" (
    "id" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "minutes" INTEGER NOT NULL DEFAULT 1,
    "isGuest" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "DailyVisit_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "DailyVisit_day_idx" ON "DailyVisit"("day");
