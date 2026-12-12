import { ShieldAlert } from "lucide-react";

export function MedicalDisclaimer() {
  return (
    <div className="no-print border-t border-[var(--border)] bg-[var(--surface-subtle)]/70 py-4 px-4 sm:px-6">
      <div className="mx-auto max-w-6xl flex items-start gap-2.5 text-xs text-[var(--ink-muted)] leading-relaxed">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5 text-[var(--accent)]" />
        <p>
          <strong className="font-semibold text-[var(--ink)]">Penafian Medis:</strong>{" "}
          Melimeal adalah sistem pendukung keputusan gizi klinis berbasis pedoman PERKENI 2021/2024,
          TKPI/DBMP Kemenkes RI, dan WHO Asia-Pacific. Rekomendasi ini tidak menggantikan diagnosis,
          penyesuaian dosis obat/insulin, atau konsultasi langsung dengan dokter dan ahli gizi terdaftar (S.Gz.).
        </p>
      </div>
    </div>
  );
}
