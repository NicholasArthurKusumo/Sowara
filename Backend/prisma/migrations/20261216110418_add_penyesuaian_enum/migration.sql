-- AlterTable
ALTER TABLE "barang" ALTER COLUMN "dibuat_pada" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

-- AlterTable
ALTER TABLE "riwayat_harga" ALTER COLUMN "berlaku_sejak" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

-- AlterTable
ALTER TABLE "transaksi" ADD COLUMN     "merek_id" TEXT,
ADD COLUMN     "merek_nama" TEXT,
ALTER COLUMN "tanggal" SET DEFAULT ((now() AT TIME ZONE 'Asia/Jakarta')::date),
ALTER COLUMN "waktu" SET DEFAULT (now() AT TIME ZONE 'Asia/Jakarta');

-- CreateTable
CREATE TABLE "stok_merek" (
    "id" SERIAL NOT NULL,
    "barang_id" INTEGER NOT NULL,
    "merek_id" TEXT NOT NULL,
    "stok" DECIMAL(12,3) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "stok_merek_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "stok_merek_barang_id_merek_id_key" ON "stok_merek"("barang_id", "merek_id");

-- AddForeignKey
ALTER TABLE "stok_merek" ADD CONSTRAINT "stok_merek_barang_id_fkey" FOREIGN KEY ("barang_id") REFERENCES "barang"("id") ON DELETE CASCADE ON UPDATE CASCADE;
