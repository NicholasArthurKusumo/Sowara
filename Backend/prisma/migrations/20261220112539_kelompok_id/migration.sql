-- AlterTable
ALTER TABLE "transaksi" ADD COLUMN     "kelompok_id" TEXT;

-- CreateIndex
CREATE INDEX "idx_transaksi_kelompok" ON "transaksi"("kelompok_id");
