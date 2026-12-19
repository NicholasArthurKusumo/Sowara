// Model prediksi sederhana (tanpa library). Semua fungsi murni, tidak menyentuh database.
// `history` = penjualan per hari dalam satuan dasar, indeks 0 = hari tertua, elemen terakhir = kemarin.

export const MA_WINDOW = 7; // jendela rata-rata bergerak
export const WEEKDAY_WEEKS = 4; // rata-rata hari yang sama selama 4 minggu terakhir
export const HORIZON_DAYS = 7; // saran stok untuk 7 hari ke depan (maksimal 7)
export const SAFETY = 0.2; // cadangan 20%

const mean = (xs: number[]) =>
   xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0;
const round1 = (x: number) => Math.round(x * 10) / 10;

// Baseline: besok sama dengan kemarin.
export const naive = (history: number[]): number =>
   history.length ? history[history.length - 1] : 0;

export const movingAverage = (history: number[], window = MA_WINDOW): number =>
   mean(history.slice(-window));

// Model: rata-rata penjualan pada hari yang sama (Senin dengan Senin, dst.) dari beberapa minggu terakhir.
// `target` = indeks hari yang diprediksi (default: hari setelah data terakhir).
export const weekdayAverage = (
   history: number[],
   target = history.length,
   weeks = WEEKDAY_WEEKS,
): number => {
   const values: number[] = [];
   for (let k = 1; k <= weeks; k++) {
      const i = target - 7 * k;
      if (i >= 0 && i < history.length) values.push(history[i]);
   }
   return values.length ? mean(values) : movingAverage(history);
};

export type Method = (history: number[], target: number) => number;

export const METHODS: Record<string, Method> = {
   'baseline (sama dengan kemarin)': (h) => naive(h),
   'rata-rata 7 hari': (h) => movingAverage(h),
   'rata-rata hari yang sama (4 minggu)': (h, t) => weekdayAverage(h, t),
};

export const mae = (errors: number[]): number => mean(errors);

export type EvalRow = { metode: string; mae: number; lebihBaikDariBaseline: number };

// Evaluasi rolling: untuk setiap hari uji, prediksi hanya dari data sebelum hari itu.
export const evaluate = (
   series: number[][],
   testDays = 28,
   minTrain = 28,
): EvalRow[] => {
   const maeByMethod = Object.entries(METHODS).map(([metode, fn]) => {
      const errors: number[] = [];
      for (const s of series) {
         const start = Math.max(minTrain, s.length - testDays);
         for (let t = start; t < s.length; t++) {
            errors.push(Math.abs(fn(s.slice(0, t), t) - s[t]));
         }
      }
      return { metode, mae: mae(errors) };
   });
   const baseline = maeByMethod[0].mae;
   return maeByMethod.map((r) => ({
      metode: r.metode,
      mae: Math.round(r.mae * 100) / 100,
      lebihBaikDariBaseline: baseline > 0 ? round1(((baseline - r.mae) / baseline) * 100) : 0,
   }));
};

export const forecastNext = (history: number[], days = HORIZON_DAYS): number[] =>
   Array.from({ length: Math.min(days, 7) }, (_, h) =>
      round1(weekdayAverage(history, history.length + h)),
   );

export type Saran = {
   forecast: number[];
   kebutuhan: number;
   targetStok: number;
   saranBeli: number;
   hariTersisa: number | null;
};

export const saranStok = (
   history: number[],
   stok: number,
   horizon = HORIZON_DAYS,
   safety = SAFETY,
): Saran => {
   const forecast = forecastNext(history, horizon);
   const kebutuhan = forecast.reduce((a, b) => a + b, 0);
   const targetStok = Math.ceil(kebutuhan * (1 + safety));
   const rata = mean(forecast);
   return {
      forecast,
      kebutuhan: round1(kebutuhan),
      targetStok,
      saranBeli: Math.max(0, targetStok - stok),
      hariTersisa: rata > 0 ? round1(stok / rata) : null,
   };
};
