"use client";

import Link from "next/link";
import { ArrowRight, Calculator, CheckCircle2, FileText, ShieldCheck, Utensils } from "lucide-react";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";
import { api } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { UserDTO } from "@/lib/types";

export default function HomePage() {
  const [user, setUser] = useState<UserDTO | null>(null);

  useEffect(() => {
    api
      .me()
      .then(setUser)
      .catch(() => setUser(null));
  }, []);

  return (
    <AppShell user={user}>
      <div className="space-y-12 pb-8">
        {/* Hero */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-2">
          <div className="lg:col-span-7 space-y-5 min-w-0">
            <Badge tone="teal">PERKENI 2021/2024 • TKPI/DBMP • WHO Asia-Pacific</Badge>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[var(--ink)] leading-[1.15]">
              Perencanaan Diet Diabetes Berbasis Bukti Klinis & Optimasi Beban Glikemik
            </h1>
            <p className="text-base text-[var(--ink-muted)] leading-relaxed max-w-2xl">
              Melimeal menghitung kebutuhan energi harian Anda secara transparan menggunakan
              Berat Badan Ideal (Broca-PERKENI), menerapkan pengaman komorbiditas (hipertensi,
              dislipidemia, gangguan ginjal, terapi insulin), dan menyusun menu harian Indonesia
              dengan Mixed-Integer Linear Programming.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link href={user ? (user.has_profile ? "/dashboard" : "/assessment") : "/auth"}>
                <Button size="lg">
                  <span>{user ? "Buka Ruang Klinis" : "Mulai Pengkajian Klinis"}</span>
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href="#metodologi">
                <Button variant="secondary" size="lg">
                  <FileText className="h-4 w-4" />
                  <span>Pelajari Metodologi Ilmiah</span>
                </Button>
              </a>
            </div>
          </div>

          {/* Concrete Audit Preview Card */}
          <Surface className="lg:col-span-5 p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-3">
              <div>
                <p className="text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                  Contoh Jejak Audit Klinis
                </p>
                <p className="text-sm font-semibold text-[var(--ink)] mt-0.5">
                  Pria, 52 thn • 168 cm / 78 kg • DM Tipe 2 + Hipertensi
                </p>
              </div>
              <Badge tone="ok">Audit Terverifikasi</Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center">
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                <p className="text-[11px] text-[var(--ink-muted)]">IMT (Asia-Pasifik)</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--ink)]">
                  {formatNumber(27.6, 1)}
                </p>
                <p className="text-[11px] text-amber-700 dark:text-amber-300 font-medium">
                  Obesitas I
                </p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                <p className="text-[11px] text-[var(--ink-muted)]">BBI Broca</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--ink)]">
                  {formatNumber(61.2, 1)} <span className="text-xs font-normal">kg</span>
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">(168 − 100) × 0,9</p>
              </div>
              <div className="rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-2.5 min-w-0">
                <p className="text-[11px] text-[var(--ink-muted)]">Target Energi</p>
                <p className="text-lg font-bold font-mono tabular-nums text-[var(--accent)]">
                  {formatInt(1744)}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">Diet DM IV (1700)</p>
              </div>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-[var(--border)]/60">
                <span className="text-[var(--ink-muted)]">Basal (30 kkal × 61,2 kg BBI)</span>
                <span className="font-mono tabular-nums font-medium">1.836 kkal</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--border)]/60">
                <span className="text-[var(--ink-muted)]">Koreksi Usia 52 thn (−5%)</span>
                <span className="font-mono tabular-nums text-amber-700 dark:text-amber-300">−91,8 kkal</span>
              </div>
              <div className="flex items-center justify-between py-1 border-b border-[var(--border)]/60">
                <span className="text-[var(--ink-muted)]">Aktivitas Sedang (+30%) & Obesitas (−30%)</span>
                <span className="font-mono tabular-nums">0,0 kkal</span>
              </div>
              <div className="flex items-center justify-between pt-1">
                <span className="font-medium text-[var(--ink)]">Batas Natrium DASH Aktif</span>
                <Badge tone="warn">≤ 1.500 mg/hari</Badge>
              </div>
            </div>
          </Surface>
        </section>

        {/* Three Scientific Pillars */}
        <section id="metodologi" className="space-y-5 pt-4 border-t border-[var(--border)]">
          <div className="max-w-2xl space-y-1.5">
            <h2 className="text-xl font-semibold tracking-tight text-[var(--ink)]">
              Tiga Pilar Arsitektur Ilmiah Melimeal
            </h2>
            <p className="text-sm text-[var(--ink-muted)]">
              Setiap rekomendasi menu memiliki dasar matematis dan batasan klinis yang dapat diaudit.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Surface className="p-5 space-y-2.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <Calculator className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-[var(--ink)]">
                1. Antropometri & Energi PERKENI
              </h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                Klasifikasi IMT konsisten (WHO Asia-Pacific / Kemenkes RI), rumus Broca dengan
                pengecualian tinggi badan (&lt;160 cm pria / &lt;150 cm wanita), serta pembanding
                Mifflin-St Jeor + batas keamanan kalori minimum.
              </p>
            </Surface>

            <Surface className="p-5 space-y-2.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-[var(--ink)]">
                2. Pengaman Komorbiditas & Obat
              </h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                Pembatasan protein otomatis (≤0,8 g/kg BBI) pada gangguan ginjal/CKD, natrium
                ≤1.500 mg untuk hipertensi, lemak jenuh &lt;7% untuk dislipidemia, serta distribusi
                karbohidrat konsisten bagi pengguna insulin atau sulfonilurea.
              </p>
            </Surface>

            <Surface className="p-5 space-y-2.5">
              <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)]">
                <Utensils className="h-4 w-4" />
              </div>
              <h3 className="text-base font-semibold text-[var(--ink)]">
                3. Optimizer MILP, GI/GL & Penukar DBMP
              </h3>
              <p className="text-sm text-[var(--ink-muted)] leading-relaxed">
                Menyusun jadwal 5 waktu makan (3 utama + 2 selingan) dari data pangan TKPI Indonesia
                dengan kontrol Beban Glikemik (GL), alergi nol-toleransi, dan fitur tukar menu 1-klik.
              </p>
            </Surface>
          </div>
        </section>

        {/* Quick Standards Summary */}
        <section className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { label: "Target HbA1c Umum", val: "< 7,0%", note: "PERKENI 2021/2024" },
              { label: "Gula Darah Puasa", val: "80–130 mg/dL", note: "Target kendali dewasa" },
              { label: "Indeks Glikemik Prioritas", val: "GI ≤ 55", note: "Beban glikemik terkontrol" },
              { label: "Kebutuhan Serat Harian", val: "20–35 g/hari", note: "Mendukung kontrol pasca makan" },
            ].map((item) => (
              <div key={item.label} className="space-y-1 min-w-0">
                <div className="flex items-center gap-1.5 text-xs text-[var(--ink-muted)]">
                  <CheckCircle2 className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                  <span className="truncate">{item.label}</span>
                </div>
                <p className="text-lg font-semibold font-mono tabular-nums text-[var(--ink)]">
                  {item.val}
                </p>
                <p className="text-[11px] text-[var(--ink-muted)]">{item.note}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
