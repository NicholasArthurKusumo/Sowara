const WIB_MS = 7 * 60 * 60 * 1000;

export const sekarangWib = () => new Date(Date.now() + WIB_MS);

export const tanggalWib = () => sekarangWib().toISOString().slice(0, 10);

export const keTanggal = (tanggal: string) =>
   new Date(`${tanggal}T00:00:00.000Z`);

export const formatWaktu = (waktu: Date) =>
   waktu.toISOString().replace('Z', '+07:00');
