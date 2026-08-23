import { Prisma } from "../generated/prisma/client.ts";
import { prisma } from "./prisma.ts";
import { deleteStoredFile } from "./fileStorage.ts";

const CLEANUP_INTERVAL_MS = 60 * 1000;
const CLEANUP_BATCH_SIZE = 50;
const MAX_BACKOFF_MS = 60 * 60 * 1000;
const MAX_POSTGRES_INTEGER = 2_147_483_647;

let cleanupRunning = false;

const retryDelay = (attempts: number): number =>
  Math.min(MAX_BACKOFF_MS, 2 ** Math.min(attempts, 10) * 1000);

export const processStorageDeletionJobs = async (
  storageKeys?: string[],
): Promise<void> => {
  if (cleanupRunning) return;
  cleanupRunning = true;

  try {
    const jobs = await prisma.storageDeletion.findMany({
      where: {
        nextAttemptAt: { lte: new Date() },
        ...(storageKeys ? { storageKey: { in: storageKeys } } : {}),
      },
      orderBy: [{ nextAttemptAt: "asc" }, { id: "asc" }],
      take: CLEANUP_BATCH_SIZE,
    });

    for (const job of jobs) {
      try {
        await deleteStoredFile(job.storageProvider, job.storageKey);
        await prisma.$transaction(async (transaction) => {
          const users = await transaction.$queryRaw<Array<{ id: number }>>(
            Prisma.sql`
              SELECT "id"
              FROM "User"
              WHERE "id" = ${job.ownerId}
              FOR UPDATE
            `,
          );

          const deletion = await transaction.storageDeletion.deleteMany({
            where: { id: job.id },
          });
          if (deletion.count !== 1 || users.length !== 1) return;

          const [storedFiles, pendingDeletions] = await Promise.all([
            transaction.storedFile.aggregate({
              where: { ownerId: job.ownerId },
              _sum: { sizeBytes: true },
            }),
            transaction.storageDeletion.aggregate({
              where: { ownerId: job.ownerId },
              _sum: { sizeBytes: true },
            }),
          ]);
          const storageUsedBytes = Math.min(
            (storedFiles._sum.sizeBytes ?? 0) +
              (pendingDeletions._sum.sizeBytes ?? 0),
            MAX_POSTGRES_INTEGER,
          );

          await transaction.user.update({
            where: { id: job.ownerId },
            data: { storageUsedBytes },
          });
        });
      } catch (error) {
        const attempts = job.attempts + 1;
        const lastError = error instanceof Error ? error.message : String(error);

        await prisma.storageDeletion.updateMany({
          where: { id: job.id },
          data: {
            attempts,
            nextAttemptAt: new Date(Date.now() + retryDelay(attempts)),
            lastError: lastError.slice(0, 1_000),
          },
        });
      }
    }
  } catch (error) {
    console.error("Unable to process storage deletion queue", error);
  } finally {
    cleanupRunning = false;
  }
};

export const startStorageCleanupWorker = (): void => {
  void processStorageDeletionJobs();

  const interval = setInterval(() => {
    void processStorageDeletionJobs();
  }, CLEANUP_INTERVAL_MS);
  interval.unref();
};
