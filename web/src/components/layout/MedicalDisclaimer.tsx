export function MedicalDisclaimer() {
  return (
    <footer className="no-print border-t border-[var(--border)] py-6 px-5 sm:px-8 mt-8">
      <div className="mx-auto max-w-5xl flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 text-xs text-[var(--ink-muted)] leading-relaxed">
        <p className="max-w-3xl">
          Melimeal menyusun rekomendasi berdasarkan pedoman PERKENI 2021/2024, TKPI/DBMP Kemenkes RI,
          dan WHO Asia-Pacific. Hasil ini bersifat edukatif dan tidak menggantikan diagnosis atau
          penyesuaian terapi dari dokter maupun ahli gizi (S.Gz.).
        </p>
        <p className="shrink-0 text-[var(--ink-muted)]/80">Tanpa akun · Tersimpan lokal</p>
      </div>
    </footer>
  );
}
