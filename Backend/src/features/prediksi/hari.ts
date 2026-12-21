// Semua perhitungan "per hari" memakai hari kalender WIB (UTC+7), dinyatakan sebagai
// bilangan bulat: jumlah hari sejak 1 Jan 1970 menurut WIB.
export const DAY_MS = 86_400_000;
export const WIB_MS = 7 * 3_600_000;

export const hariWib = (waktu: Date): number =>
   Math.floor((waktu.getTime() + WIB_MS) / DAY_MS);

// Jam 12.00 WIB pada hari tersebut (dipakai seed supaya tidak bergeser hari).
export const siangWib = (hari: number): Date =>
   new Date(hari * DAY_MS - WIB_MS + 12 * 3_600_000);

// 0 = Minggu ... 6 = Sabtu. 1 Jan 1970 adalah hari Kamis.
export const hariDalamMinggu = (hari: number): number => (hari + 4) % 7;
