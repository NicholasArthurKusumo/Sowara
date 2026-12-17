// Jalankan: npm run prediksi:eval   (tidak butuh database)
// Mencetak MAE tiap metode pada data simulasi, untuk dicatat di Log Evaluasi.
import { evaluate } from './forecast.js';
import { simulateAll } from './simulate.js';

const rows = evaluate(simulateAll(120).map((i) => i.series));

console.log('Evaluasi rolling, 28 hari uji terakhir, data simulasi (5 barang)\n');
console.table(
   rows.map((r) => ({
      metode: r.metode,
      'MAE (unit/hari)': r.mae,
      'lebih baik dari baseline (%)': r.lebihBaikDariBaseline,
   })),
);
console.log('\nCatatan: pola mingguan pada data ini dibuat oleh simulator, jadi ulangi evaluasi di data asli.');
