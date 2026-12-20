-- AlterTable
ALTER TABLE "JobFile" ADD COLUMN     "cvId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "JobFile_cvId_key" ON "JobFile"("cvId");

-- AddForeignKey
ALTER TABLE "JobFile" ADD CONSTRAINT "JobFile_cvId_fkey" FOREIGN KEY ("cvId") REFERENCES "CvVersion"("id") ON DELETE CASCADE ON UPDATE CASCADE;

