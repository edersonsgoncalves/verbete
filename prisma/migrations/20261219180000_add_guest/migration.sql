-- AlterTable
ALTER TABLE "games" ADD COLUMN     "guestId" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "games_guestId_mode_wordDate_key" ON "games"("guestId", "mode", "wordDate");

