"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api, ApiClientError } from "@/lib/api-client";
import { cn, formatInt, formatNumber } from "@/lib/format";
import type { ProgressLogDTO } from "@/lib/types";
import { useGuestSession } from "@/lib/useAuth";

type ChartMode = "glucose" | "weight" | "hba1c";

const NOTE_PRESETS = ["Sebelum Sarapan", "2 Jam Setelah Makan", "Sebelum Tidur", "Kontrol Rutin"];

function InteractiveTrendChart({
  logs,
  mode,
}: {
  logs: ProgressLogDTO[];
  mode: ChartMode;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const width = 640;
  const height = 215;
  const padX = 44;
  const padY = 22;

  const toX = (idx: number, total: number) =>
    total <= 1 ? padX + (width - 2 * padX) / 2 : padX + (idx / (total - 1)) * (width - 2 * padX);

  if (mode === "glucose") {
    const fbgPoints = logs.filter((l) => l.fbg_mg_dl !== null);
    const ppbgPoints = logs.filter((l) => l.ppbg_mg_dl !== null);
    if (fbgPoints.length === 0 && ppbgPoints.length === 0) {
      return (
        <p className="text-xs text-[var(--ink-muted)] py-10 text-center">
          Catat minimal satu angka GDP atau GD2PP untuk melihat grafik gula darah Anda.
        </p>
      );
    }

    const allVals = [
      ...fbgPoints.map((p) => p.fbg_mg_dl || 0),
      ...ppbgPoints.map((p) => p.ppbg_mg_dl || 0),
      180,
      80,
    ];
    const minVal = Math.max(40, Math.min(...allVals) - 15);
    const maxVal = Math.max(...allVals) + 20;
    const toY = (val: number) =>
      height - padY - ((val - minVal) / Math.max(1, maxVal - minVal)) * (height - 2 * padY);

    const buildPolyline = (pts: number[]) =>
      pts.map((v, i) => `${toX(i, pts.length)},${toY(v)}`).join(" ");

    const selectedLog =
      logs.find((l) => l.id === selectedId) ?? logs[logs.length - 1] ?? null;

    return (
      <div className="space-y-4">
        {selectedLog && (
          <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2.5 border-b border-[var(--border)] text-xs">
            <span className="font-mono tabular-nums text-[var(--ink-muted)]">
              {selectedLog.recorded_date}
            </span>
            <div className="flex flex-wrap gap-4 font-mono tabular-nums text-[var(--ink-muted)]">
              <span>
                GDP{" "}
                <strong className="font-medium text-[var(--accent)]">
                  {selectedLog.fbg_mg_dl !== null ? `${formatInt(selectedLog.fbg_mg_dl)} mg/dL` : "—"}
                </strong>
              </span>
              <span>
                GD2PP{" "}
                <strong className="font-medium text-[var(--ink)]">
                  {selectedLog.ppbg_mg_dl !== null ? `${formatInt(selectedLog.ppbg_mg_dl)} mg/dL` : "—"}
                </strong>
              </span>
            </div>
          </div>
        )}

        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Grafik tren gula darah puasa dan 2 jam pasca makan"
        >
          {[80, 130, 180].map((ref) => {
            const y = toY(ref);
            return (
              <g key={ref}>
                <line
                  x1={padX}
                  x2={width - 14}
                  y1={y}
                  y2={y}
                  stroke="var(--border)"
                  strokeWidth="1"
                  strokeDasharray="3 4"
                />
                <text x={4} y={y + 4} className="fill-[var(--ink-muted)] text-[10px] font-mono">
                  {ref}
                </text>
              </g>
            );
          })}

          {fbgPoints.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2"
              points={buildPolyline(fbgPoints.map((l) => l.fbg_mg_dl || 0))}
            />
          )}
          {fbgPoints.map((p, i) => (
            <circle
              key={`fbg-${p.id}`}
              cx={toX(i, fbgPoints.length)}
              cy={toY(p.fbg_mg_dl || 0)}
              r={selectedLog?.id === p.id ? "5.5" : "4"}
              fill="var(--accent)"
              className="cursor-pointer transition-all"
              onClick={() => setSelectedId(p.id)}
            />
          ))}

          {ppbgPoints.length > 1 && (
            <polyline
              fill="none"
              stroke="var(--ink)"
              strokeOpacity={0.6}
              strokeWidth="1.75"
              strokeDasharray="4 4"
              points={buildPolyline(ppbgPoints.map((l) => l.ppbg_mg_dl || 0))}
            />
          )}
          {ppbgPoints.map((p, i) => (
            <circle
              key={`ppbg-${p.id}`}
              cx={toX(i, ppbgPoints.length)}
              cy={toY(p.ppbg_mg_dl || 0)}
              r={selectedLog?.id === p.id ? "5" : "3.5"}
              fill="var(--ink)"
              fillOpacity={0.8}
              className="cursor-pointer transition-all"
              onClick={() => setSelectedId(p.id)}
            />
          ))}
        </svg>

        <div className="flex flex-wrap items-center gap-5 text-[11px] text-[var(--ink-muted)] pt-1">
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--accent)]" />
            GDP (Target 80–130 mg/dL)
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full bg-[var(--ink)] opacity-75" />
            GD2PP (Target &lt; 180 mg/dL)
          </span>
        </div>
      </div>
    );
  }

  const singlePoints =
    mode === "weight"
      ? logs
          .filter((l) => l.weight_kg !== null)
          .map((l) => ({ id: l.id, date: l.recorded_date, val: l.weight_kg || 0 }))
      : logs
          .filter((l) => l.hba1c_pct !== null)
          .map((l) => ({ id: l.id, date: l.recorded_date, val: l.hba1c_pct || 0 }));

  if (singlePoints.length === 0) {
    return (
      <p className="text-xs text-[var(--ink-muted)] py-10 text-center">
        Belum ada catatan {mode === "weight" ? "berat badan (kg)" : "HbA1c (%)"} untuk digrafikkan.
      </p>
    );
  }

  const rawMin = Math.min(...singlePoints.map((p) => p.val));
  const rawMax = Math.max(...singlePoints.map((p) => p.val));
  const padVal = mode === "weight" ? 3 : 0.8;
  const minVal = Math.max(0, rawMin - padVal);
  const maxVal = rawMax + padVal;
  const toY = (val: number) =>
    height - padY - ((val - minVal) / Math.max(0.5, maxVal - minVal)) * (height - 2 * padY);

  const selectedPt =
    singlePoints.find((p) => p.id === selectedId) ?? singlePoints[singlePoints.length - 1];

  return (
    <div className="space-y-4">
      {selectedPt && (
        <div className="flex items-baseline justify-between pb-2.5 border-b border-[var(--border)] text-xs">
          <span className="font-mono tabular-nums text-[var(--ink-muted)]">{selectedPt.date}</span>
          <span className="font-mono tabular-nums font-medium text-[var(--accent)]">
            {formatNumber(selectedPt.val, 1)} {mode === "weight" ? "kg" : "%"}
          </span>
        </div>
      )}
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto overflow-visible">
        {[minVal, (minVal + maxVal) / 2, maxVal].map((tick) => {
          const y = toY(tick);
          return (
            <g key={tick}>
              <line
                x1={padX}
                x2={width - 14}
                y1={y}
                y2={y}
                stroke="var(--border)"
                strokeWidth="1"
                strokeDasharray="3 4"
              />
              <text x={4} y={y + 4} className="fill-[var(--ink-muted)] text-[10px] font-mono">
                {formatNumber(tick, 1)}
              </text>
            </g>
          );
        })}
        {singlePoints.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2"
            points={singlePoints.map((p, i) => `${toX(i, singlePoints.length)},${toY(p.val)}`).join(" ")}
          />
        )}
        {singlePoints.map((p, i) => (
          <circle
            key={p.id}
            cx={toX(i, singlePoints.length)}
            cy={toY(p.val)}
            r={selectedPt?.id === p.id ? "5.5" : "4"}
            fill="var(--accent)"
            className="cursor-pointer transition-all"
            onClick={() => setSelectedId(p.id)}
          />
        ))}
      </svg>
    </div>
  );
}

export default function TrackingPage() {
  const { user, setUser, loading: sessionLoading, error: sessionError, refreshSession } =
    useGuestSession();
  const [logs, setLogs] = useState<ProgressLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [chartMode, setChartMode] = useState<ChartMode>("glucose");

  const [recordedDate, setRecordedDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [weightKg, setWeightKg] = useState("");
  const [fbg, setFbg] = useState("");
  const [ppbg, setPpbg] = useState("");
  const [hba1c, setHba1c] = useState("");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!user) return;
    let active = true;
    api
      .getTrackingLogs()
      .then((list) => {
        if (!active) return;
        setLogs(list);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof ApiClientError ? err.message : "Gagal memuat riwayat pemantauan.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmitting(true);
    try {
      const created = await api.createTrackingLog({
        recorded_date: recordedDate,
        weight_kg: weightKg ? Number(weightKg) : null,
        fbg_mg_dl: fbg ? Number(fbg) : null,
        ppbg_mg_dl: ppbg ? Number(ppbg) : null,
        hba1c_pct: hba1c ? Number(hba1c) : null,
        notes,
      });
      setLogs((prev) =>
        [...prev, created].sort((a, b) => a.recorded_date.localeCompare(b.recorded_date)),
      );
      setWeightKg("");
      setFbg("");
      setPpbg("");
      setHba1c("");
      setNotes("");
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal menyimpan catatan.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    setErrorMsg(null);
    try {
      await api.deleteTrackingLog(id);
      setLogs((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal menghapus catatan.");
    }
  };

  if (sessionLoading || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  if (sessionError) {
    return (
      <AppShell user={user}>
        <div className="py-12 border-t border-[var(--border)] max-w-lg space-y-4">
          <h1 className="font-serif text-3xl font-normal tracking-tight text-[var(--ink)]">
            Koneksi belum tersambung
          </h1>
          <p className="text-sm text-[var(--ink-muted)]">{sessionError}</p>
          <Button onClick={refreshSession}>Muat Ulang</Button>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setLogs([]);
      }}
    >
      <div className="space-y-10">
        <header className="space-y-2 border-b border-[var(--border)] pb-6">
          <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[var(--ink)]">
            Pemantauan gula darah
          </h1>
          <p className="text-sm text-[var(--ink-muted)] max-w-xl">
            Catat pemeriksaan harian Anda dan ketuk titik pada grafik untuk meninjau tren.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Entry Form */}
          <section className="lg:col-span-4 space-y-5 min-w-0">
            <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
              Catat pengukuran
            </h2>

            {errorMsg && (
              <div className="border-l-2 border-red-600 pl-3 py-1 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs text-[var(--ink-muted)]">Tanggal</label>
                <Input
                  type="date"
                  required
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label className="block text-xs text-[var(--ink-muted)]">GDP (mg/dL)</label>
                  <Input
                    type="number"
                    min={30}
                    max={900}
                    value={fbg}
                    onChange={(e) => setFbg(e.target.value)}
                    placeholder="118"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[var(--ink-muted)]">GD2PP (mg/dL)</label>
                  <Input
                    type="number"
                    min={30}
                    max={1000}
                    value={ppbg}
                    onChange={(e) => setPpbg(e.target.value)}
                    placeholder="156"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[var(--ink-muted)]">Berat (kg)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min={25}
                    max={350}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="72.5"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs text-[var(--ink-muted)]">HbA1c (%)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min={3.5}
                    max={20}
                    value={hba1c}
                    onChange={(e) => setHba1c(e.target.value)}
                    placeholder="7.0"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs text-[var(--ink-muted)]">Waktu / Catatan</label>
                <div className="flex flex-wrap gap-x-3 gap-y-1.5">
                  {NOTE_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setNotes(preset)}
                      className={cn(
                        "text-[11px] pb-0.5 border-b transition-colors cursor-pointer",
                        notes === preset
                          ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                          : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:border-[var(--border-strong)]",
                      )}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ketik catatan singkat..."
                />
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                <Plus className="h-4 w-4" />
                <span>{submitting ? "Menyimpan..." : "Simpan pengukuran"}</span>
              </Button>
            </form>
          </section>

          {/* Chart & History */}
          <div className="lg:col-span-8 lg:border-l lg:border-[var(--border)] lg:pl-10 space-y-10 min-w-0">
            <section className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-3 border-b border-[var(--border)] pb-3">
                <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Grafik perkembangan ({logs.length} entri)
                </h2>
                <div className="flex items-center gap-5 self-start sm:self-auto">
                  {(
                    [
                      { id: "glucose", label: "Gula Darah" },
                      { id: "weight", label: "Berat" },
                      { id: "hba1c", label: "HbA1c" },
                    ] as { id: ChartMode; label: string }[]
                  ).map((tab) => (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setChartMode(tab.id)}
                      className={cn(
                        "-mb-[13px] pb-3 text-xs border-b-2 transition-colors cursor-pointer",
                        chartMode === tab.id
                          ? "border-[var(--ink)] text-[var(--ink)] font-medium"
                          : "border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)]",
                      )}
                    >
                      {tab.label}
                    </button>
                  ))}
                </div>
              </div>
              <InteractiveTrendChart logs={logs} mode={chartMode} />
            </section>

            <section className="space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                Riwayat catatan
              </h2>

              {/* Mobile friendly list */}
              <div className="md:hidden border-t border-[var(--border)] divide-y divide-[var(--border)]">
                {logs.length === 0 ? (
                  <p className="py-8 text-xs text-[var(--ink-muted)]">
                    Belum ada catatan pemantauan. Tambahkan pengukuran pertama Anda di atas.
                  </p>
                ) : (
                  logs
                    .slice()
                    .reverse()
                    .map((log) => (
                      <div key={log.id} className="py-4 space-y-2.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono tabular-nums font-medium text-[var(--ink)]">
                            {log.recorded_date}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleDelete(log.id)}
                            aria-label="Hapus catatan"
                            className="inline-flex h-8 w-8 items-center justify-center rounded text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 font-mono tabular-nums">
                          <div>
                            <span className="text-[11px] text-[var(--ink-muted)] block">GDP</span>
                            <span>
                              {log.fbg_mg_dl !== null ? `${formatInt(log.fbg_mg_dl)} mg/dL` : "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--ink-muted)] block">GD2PP</span>
                            <span>
                              {log.ppbg_mg_dl !== null ? `${formatInt(log.ppbg_mg_dl)} mg/dL` : "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--ink-muted)] block">Berat</span>
                            <span>
                              {log.weight_kg !== null ? `${formatNumber(log.weight_kg, 1)} kg` : "—"}
                            </span>
                          </div>
                          <div>
                            <span className="text-[11px] text-[var(--ink-muted)] block">HbA1c</span>
                            <span>
                              {log.hba1c_pct !== null ? `${formatNumber(log.hba1c_pct, 1)}%` : "—"}
                            </span>
                          </div>
                        </div>
                        {log.notes && (
                          <p className="text-[11px] text-[var(--ink-muted)]">{log.notes}</p>
                        )}
                      </div>
                    ))
                )}
              </div>

              {/* Desktop & Tablet table */}
              <div className="hidden md:block overflow-x-auto border-t border-[var(--border)]">
                <table className="w-full text-left text-xs">
                  <thead className="text-[11px] uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border)]">
                    <tr>
                      <th className="py-2.5 pr-4 font-medium">Tanggal</th>
                      <th className="py-2.5 px-3 font-medium text-right">GDP</th>
                      <th className="py-2.5 px-3 font-medium text-right">GD2PP</th>
                      <th className="py-2.5 px-3 font-medium text-right">BB (kg)</th>
                      <th className="py-2.5 px-3 font-medium text-right">HbA1c</th>
                      <th className="py-2.5 px-3 font-medium">Catatan</th>
                      <th className="py-2.5 pl-3 font-medium text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-[var(--ink-muted)]">
                          Belum ada catatan pemantauan. Tambahkan pengukuran pertama Anda di sebelah kiri.
                        </td>
                      </tr>
                    ) : (
                      logs
                        .slice()
                        .reverse()
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-[var(--surface-subtle)]/50 transition-colors">
                            <td className="py-3 pr-4 font-mono tabular-nums whitespace-nowrap text-[var(--ink)]">
                              {log.recorded_date}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                              {log.fbg_mg_dl !== null ? (
                                <Badge
                                  tone={
                                    log.fbg_mg_dl < 70
                                      ? "danger"
                                      : log.fbg_mg_dl <= 130
                                        ? "ok"
                                        : "warn"
                                  }
                                >
                                  {formatInt(log.fbg_mg_dl)} mg/dL
                                </Badge>
                              ) : (
                                "—"
                              )}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums text-right whitespace-nowrap">
                              {log.ppbg_mg_dl !== null ? `${formatInt(log.ppbg_mg_dl)} mg/dL` : "—"}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums text-right">
                              {formatNumber(log.weight_kg, 1)}
                            </td>
                            <td className="py-3 px-3 font-mono tabular-nums text-right">
                              {log.hba1c_pct !== null ? `${formatNumber(log.hba1c_pct, 1)}%` : "—"}
                            </td>
                            <td className="py-3 px-3 text-[var(--ink-muted)] max-w-[180px] truncate">
                              {log.notes || "—"}
                            </td>
                            <td className="py-3 pl-3 text-right">
                              <button
                                type="button"
                                onClick={() => handleDelete(log.id)}
                                aria-label="Hapus catatan"
                                className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-muted)] hover:text-red-600 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </td>
                          </tr>
                        ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
