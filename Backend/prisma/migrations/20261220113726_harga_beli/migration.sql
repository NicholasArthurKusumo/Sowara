-- AlterTable
ALTER TABLE "barang" ADD COLUMN     "harga_beli" INTEGER;

-- AlterTable
ALTER TABLE "transaksi" ALTER COLUMN "total" DROP NOT NULL;
