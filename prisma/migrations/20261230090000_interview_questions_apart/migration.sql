-- AlterTable
ALTER TABLE "Answer" ADD COLUMN     "fromInterview" BOOLEAN NOT NULL DEFAULT false;

-- The questions that practice interviews already added: saved together with an
-- interview, in one transaction, so within seconds of it. They had been hidden
-- under an open job until known; now none of them shows there.
UPDATE "Answer" a
SET "fromInterview" = true, "hidden" = false
FROM "Interview" i
WHERE i."userId" = a."userId"
  AND a."createdAt" BETWEEN i."createdAt" - INTERVAL '10 seconds' AND i."createdAt" + INTERVAL '10 seconds';
