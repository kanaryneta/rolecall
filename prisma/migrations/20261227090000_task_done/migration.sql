-- AlterTable
ALTER TABLE "Job" ADD COLUMN     "dismissed" TEXT[] DEFAULT ARRAY[]::TEXT[],
ADD COLUMN     "followedUpOn" DATE;
