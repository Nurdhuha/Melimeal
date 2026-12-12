"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { ProgressLogDTO } from "@/lib/types";
import { useRequireAuth } from "@/lib/useAuth";

function GlucoseTrendSvg({ logs }: { logs: ProgressLogDTO[] }) {
  const fbgPoints = logs.filter((l) => l.fbg_mg_dl !== null);
  const ppbgPoints = logs.filter((l) => l.ppbg_mg_dl !== null);
  if (fbgPoints.length === 0 && ppbgPoints.length === 0) {
    return (
      <p className="text-xs text-[var(--ink-muted)] py-10 text-center">
        Tambahkan minimal satu catatan GDP atau GD2PP untuk menampilkan grafik tren glikemik.
      </p>
    );
  }

  const width = 640;
  const height = 210;
  const padX = 42;
  const padY = 22;
  const allVals = [
    ...fbgPoints.map((p) => p.fbg_mg_dl || 0),
    ...ppbgPoints.map((p) => p.ppbg_mg_dl || 0),
    180,
    80,
  ];
  const minVal = Math.max(40, Math.min(...allVals) - 15);
  const maxVal = Math.max(...allVals) + 20;

  const toX = (idx: number, total: number) =>
    total <= 1 ? padX + (width - 2 * padX) / 2 : padX + (idx / (total - 1)) * (width - 2 * padX);
  const toY = (val: number) =>
    height - padY - ((val - minVal) / Math.max(1, maxVal - minVal)) * (height - 2 * padY);

  const buildPolyline = (pts: { val: number }[]) =>
    pts.map((p, i) => `${toX(i, pts.length)},${toY(p.val)}`).join(" ");

  const fbgLine = buildPolyline(fbgPoints.map((l) => ({ val: l.fbg_mg_dl || 0 })));
  const ppbgLine = buildPolyline(ppbgPoints.map((l) => ({ val: l.ppbg_mg_dl || 0 })));

  return (
    <div className="space-y-2">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Grafik tren gula darah puasa dan 2 jam postprandial"
      >
        {/* Reference thresholds */}
        {[80, 130, 180].map((ref) => {
          const y = toY(ref);
          return (
            <g key={ref}>
              <line
                x1={padX}
                x2={width - 14}
                y1={y}
                y2={y}
                stroke="currentColor"
                strokeOpacity={0.14}
                strokeDasharray="4 4"
              />
              <text
                x={6}
                y={y + 4}
                className="fill-[var(--ink-muted)] text-[10px] font-mono"
              >
                {ref}
              </text>
            </g>
          );
        })}

        {fbgPoints.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--accent)"
            strokeWidth="2.5"
            points={fbgLine}
          />
        )}
        {fbgPoints.map((p, i) => (
          <circle
            key={`fbg-${p.id}`}
            cx={toX(i, fbgPoints.length)}
            cy={toY(p.fbg_mg_dl || 0)}
            r="4"
            fill="var(--accent)"
          />
        ))}

        {ppbgPoints.length > 1 && (
          <polyline
            fill="none"
            stroke="var(--ink)"
            strokeOpacity={0.65}
            strokeWidth="2"
            strokeDasharray="5 3"
            points={ppbgLine}
          />
        )}
        {ppbgPoints.map((p, i) => (
          <circle
            key={`ppbg-${p.id}`}
            cx={toX(i, ppbgPoints.length)}
            cy={toY(p.ppbg_mg_dl || 0)}
            r="3.5"
            fill="var(--ink)"
            fillOpacity={0.75}
          />
        ))}
      </svg>
      <div className="flex flex-wrap items-center gap-4 text-[11px] text-[var(--ink-muted)] px-2">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--accent)]" />
          GDP (Target PERKENI 80–130 mg/dL)
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-[var(--ink)] opacity-75" />
          GD2PP (Target PERKENI &lt; 180 mg/dL)
        </span>
      </div>
    </div>
  );
}

export default function TrackingPage() {
  const { user, loading: authLoading } = useRequireAuth();
  const [logs, setLogs] = useState<ProgressLogDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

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
        setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal memuat riwayat pemantauan.");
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

  if (authLoading || !user || loading) {
    return (
      <AppShell user={user}>
        <div className="py-16 flex justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-[var(--accent)]" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell user={user}>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-mono uppercase tracking-wider text-[var(--accent)]">
            Pemantauan Longitudinal
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Tren Gula Darah, HbA1c & Berat Badan
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Entry Form */}
          <Surface className="lg:col-span-4 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-[var(--ink)]">Catat Pengukuran Baru</h2>

            {errorMsg && (
              <div className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-3">
              <div className="space-y-1">
                <label className="block text-xs font-medium">Tanggal</label>
                <Input
                  type="date"
                  required
                  value={recordedDate}
                  onChange={(e) => setRecordedDate(e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="block text-xs font-medium">Berat (kg)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min={25}
                    max={350}
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="76.5"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">HbA1c (%)</label>
                  <Input
                    type="number"
                    step="0.1"
                    min={3.5}
                    max={20}
                    value={hba1c}
                    onChange={(e) => setHba1c(e.target.value)}
                    placeholder="7.1"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">GDP (mg/dL)</label>
                  <Input
                    type="number"
                    min={30}
                    max={900}
                    value={fbg}
                    onChange={(e) => setFbg(e.target.value)}
                    placeholder="118"
                  />
                </div>
                <div className="space-y-1">
                  <label className="block text-xs font-medium">GD2PP (mg/dL)</label>
                  <Input
                    type="number"
                    min={30}
                    max={1000}
                    value={ppbg}
                    onChange={(e) => setPpbg(e.target.value)}
                    placeholder="156"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="block text-xs font-medium">Catatan</label>
                <Input
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Contoh: sebelum sarapan / setelah makan"
                />
              </div>
              <Button type="submit" className="w-full" disabled={submitting}>
                <Plus className="h-4 w-4" />
                <span>{submitting ? "Menyimpan..." : "Simpan Catatan"}</span>
              </Button>
            </form>
          </Surface>

          {/* Chart & History Table */}
          <div className="lg:col-span-8 space-y-4 min-w-0">
            <Surface className="p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-[var(--ink)]">
                  Grafik Tren Glukosa Darah (mg/dL)
                </h2>
                <Badge tone="neutral">{logs.length} entri</Badge>
              </div>
              <GlucoseTrendSvg logs={logs} />
            </Surface>

            <Surface className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[var(--surface-subtle)] text-[11px] uppercase tracking-wider text-[var(--ink-muted)] border-b border-[var(--border)]">
                    <tr>
                      <th className="py-2.5 px-4 font-medium">Tanggal</th>
                      <th className="py-2.5 px-3 font-medium text-right">BB (kg)</th>
                      <th className="py-2.5 px-3 font-medium text-right">GDP</th>
                      <th className="py-2.5 px-3 font-medium text-right">GD2PP</th>
                      <th className="py-2.5 px-3 font-medium text-right">HbA1c</th>
                      <th className="py-2.5 px-3 font-medium">Catatan</th>
                      <th className="py-2.5 px-4 font-medium text-right">Hapus</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border)]">
                    {logs.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-6 px-4 text-center text-[var(--ink-muted)]">
                          Belum ada catatan pemantauan.
                        </td>
                      </tr>
                    ) : (
                      logs
                        .slice()
                        .reverse()
                        .map((log) => (
                          <tr key={log.id} className="hover:bg-[var(--surface-subtle)]/40">
                            <td className="py-2.5 px-4 font-mono tabular-nums">{log.recorded_date}</td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                              {formatNumber(log.weight_kg, 1)}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                              {log.fbg_mg_dl !== null ? `${formatInt(log.fbg_mg_dl)} mg/dL` : "—"}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                              {log.ppbg_mg_dl !== null ? `${formatInt(log.ppbg_mg_dl)} mg/dL` : "—"}
                            </td>
                            <td className="py-2.5 px-3 font-mono tabular-nums text-right">
                              {log.hba1c_pct !== null ? `${formatNumber(log.hba1c_pct, 1)}%` : "—"}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--ink-muted)] max-w-[200px] truncate">
                              {log.notes || "—"}
                            </td>
                            <td className="py-2.5 px-4 text-right">
                              <button
                                type="button"
                                onClick={() => handleDelete(log.id)}
                                aria-label="Hapus catatan"
                                className="inline-flex h-7 w-7 items-center justify-center rounded text-[var(--ink-muted)] hover:text-red-600 hover:bg-red-500/10 cursor-pointer"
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
            </Surface>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
