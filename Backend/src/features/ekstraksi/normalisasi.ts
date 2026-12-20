const SALAH_DENGAR_SEKILO =
   /(?<![\p{L}\p{N}])(?:seklio|sekiloan)(?![\p{L}\p{N}])/giu;

export const normalisasiTeks = (teks: string) =>
   teks.replace(SALAH_DENGAR_SEKILO, 'sekilo');
