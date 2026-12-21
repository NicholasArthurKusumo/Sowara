export type HasilBanding = {
   hilang: string[];
   lebih: string[];
   salahNama: { katalog: string; db: string }[];
};

export const bandingkanNama = (
   katalog: string[],
   db: string[],
): HasilBanding => {
   const hilang: string[] = [];
   const salahNama: HasilBanding['salahNama'] = [];
   const terpakai = new Set<string>();

   for (const nama of katalog) {
      if (db.includes(nama)) {
         terpakai.add(nama);
         continue;
      }
      const mirip = db.find((d) => d.toLowerCase() === nama.toLowerCase());
      if (mirip) {
         terpakai.add(mirip);
         salahNama.push({ katalog: nama, db: mirip });
      } else {
         hilang.push(nama);
      }
   }

   const lebih = db.filter((d) => !terpakai.has(d));
   return { hilang, lebih, salahNama };
};

export const jumlahSelisih = (hasil: HasilBanding) =>
   hasil.hilang.length + hasil.lebih.length + hasil.salahNama.length;
