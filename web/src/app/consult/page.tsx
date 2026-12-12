"use client";

import Link from "next/link";
import { AlertOctagon, ArrowRight, Loader2, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { ConsultMessageDTO, ProfileResponse } from "@/lib/types";
import { useGuestSession } from "@/lib/useAuth";

const QUICK_PROMPTS = [
  "Berapa porsi nasi merah yang aman sekali makan?",
  "Buah apa yang aman dan buah apa yang sebaiknya dibatasi?",
  "Apa itu Aturan 15-15 saat gula darah turun mendadak?",
  "Bagaimana batas garam natrium jika ada hipertensi?",
  "Bolehkah camilan sore bila memakai terapi insulin?",
];

function FormattedText({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*|\*[^*]+\*)/g);
  return (
    <>
      {parts.map((part, idx) => {
        if (part.startsWith("**") && part.endsWith("**")) {
          return (
            <strong key={idx} className="font-semibold text-[var(--ink)]">
              {part.slice(2, -2)}
            </strong>
          );
        }
        if (part.startsWith("*") && part.endsWith("*")) {
          return (
            <em key={idx} className="italic text-[var(--ink-muted)]">
              {part.slice(1, -1)}
            </em>
          );
        }
        return <span key={idx}>{part}</span>;
      })}
    </>
  );
}

export default function ConsultPage() {
  const { user, setUser, loading: sessionLoading, error: sessionError, refreshSession } =
    useGuestSession();
  const [profile, setProfile] = useState<ProfileResponse | null>(null);
  const [messages, setMessages] = useState<ConsultMessageDTO[]>([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    let active = true;
    Promise.all([
      api.getProfile().catch((err) => {
        if (err instanceof ApiClientError && err.status === 404) return null;
        throw err;
      }),
      api.getConsultMessages(),
    ])
      .then(([prof, msgs]) => {
        if (!active) return;
        setProfile(prof);
        setMessages(msgs);
        setLoading(false);
      })
      .catch((err) => {
        if (!active) return;
        setErrorMsg(
          err instanceof ApiClientError ? err.message : "Gagal memuat riwayat konsultasi.",
        );
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

  const sendQuestion = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed || sending) return;
    setErrorMsg(null);
    setSending(true);
    const tempId = `temp-${Date.now()}`;
    const optimisticUser: ConsultMessageDTO = {
      id: tempId,
      role: "user",
      content: trimmed,
      citations: [],
      red_flag_detected: false,
      mode: "user",
      created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setQuestion("");

    try {
      const reply = await api.askConsult(trimmed);
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setMessages((prev) => prev.filter((msg) => msg.id !== tempId));
      setQuestion(trimmed);
      setErrorMsg(err instanceof ApiClientError ? err.message : "Gagal mengirim pertanyaan.");
    } finally {
      setSending(false);
    }
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    sendQuestion(question);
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
        <Surface className="p-8 text-center space-y-4 max-w-lg mx-auto my-8">
          <h1 className="text-xl font-bold text-[var(--ink)]">Koneksi Belum Tersambung</h1>
          <p className="text-sm text-[var(--ink-muted)]">{sessionError}</p>
          <Button onClick={refreshSession}>Muat Ulang</Button>
        </Surface>
      </AppShell>
    );
  }

  return (
    <AppShell
      user={user}
      onSessionReset={(fresh) => {
        setUser(fresh);
        setProfile(null);
        setMessages([]);
      }}
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Tanya Asisten Gizi Diabetes
          </h1>
          <p className="text-xs sm:text-sm text-[var(--ink-muted)] mt-0.5">
            Klik salah satu pertanyaan cepat atau ketik pertanyaan Anda sendiri.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Context & Quick Questions */}
          <div className="lg:col-span-4 space-y-4 min-w-0">
            <Surface className="p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xs font-semibold text-[var(--ink)]">Profil Gizi Aktif</h2>
                {profile && <Badge tone="ok">Tersinkron</Badge>}
              </div>
              {profile ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Kondisi</span>
                    <span className="font-medium text-right">{profile.diabetes_type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Target Kalori</span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                      {formatInt(profile.assessment.energy.target_kcal)} kkal
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">BB Ideal</span>
                    <span className="font-mono tabular-nums">
                      {formatNumber(profile.assessment.anthropometry.bbi_kg, 1)} kg
                    </span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)] shrink-0">Komorbid</span>
                    <span className="text-right">{profile.comorbidities.join(", ")}</span>
                  </div>
                  <div className="flex justify-between gap-2">
                    <span className="text-[var(--ink-muted)] shrink-0">Pantangan</span>
                    <span className="text-right">{profile.allergies.join(", ")}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    Anda belum mengisi profil tubuh. Jawaban tetap berfungsi memakai panduan umum PERKENI, atau isi profil agar lebih personal.
                  </p>
                  <Link href="/assessment" className="inline-block">
                    <Button variant="secondary" size="sm">
                      <span>Isi Profil Gizi</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </Surface>

            <Surface className="p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[var(--ink)]">Pertanyaan Populer (1 Klik)</p>
              <div className="space-y-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => sendQuestion(q)}
                    className="w-full text-left rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3 py-2 text-xs text-[var(--ink)] hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]/30 transition-all duration-150 active:scale-[0.99] cursor-pointer min-h-[40px]"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </Surface>
          </div>

          {/* Chat Workspace */}
          <Surface className="lg:col-span-8 flex flex-col min-h-[460px] min-w-0">
            <div className="flex-1 p-4 sm:p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2 max-w-md mx-auto">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    Mulai Tanya Seputar Makanan & Gula Darah
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    Misalnya soal porsi nasi, buah aman, camilan malam, aturan hipoglikemia, atau
                    pantangan saat hipertensi dan gangguan ginjal.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={
                      msg.role === "user"
                        ? "ml-auto max-w-[85%] rounded-xl bg-[var(--accent)] text-[var(--accent-ink)] px-4 py-3 text-sm"
                        : "mr-auto max-w-full rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/60 px-4 py-3.5 text-sm space-y-2.5"
                    }
                  >
                    {msg.red_flag_detected && (
                      <div className="flex items-center gap-2 text-xs font-semibold text-red-700 dark:text-red-400">
                        <AlertOctagon className="h-4 w-4 shrink-0" />
                        <span>Deteksi Tanda Bahaya Medis — Segera Hubungi Dokter/IGD</span>
                      </div>
                    )}
                    <div className="whitespace-pre-line leading-relaxed text-[13px] break-words">
                      <FormattedText text={msg.content} />
                    </div>
                    {msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-2 border-t border-[var(--border)]/70">
                        {msg.citations.map((cit) => (
                          <Badge
                            key={cit}
                            tone="neutral"
                            className="whitespace-normal text-left break-words max-w-full"
                          >
                            {cit}
                          </Badge>
                        ))}
                      </div>
                    )}
                  </div>
                ))
              )}
              {sending && (
                <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[var(--accent)]" />
                  <span>Menyiapkan jawaban klinis...</span>
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="mx-5 mb-2 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="border-t border-[var(--border)] p-3.5 flex items-center gap-2.5"
            >
              <Input
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="Ketik pertanyaan gizi atau gula darah Anda..."
                minLength={3}
                disabled={sending}
              />
              <Button type="submit" disabled={sending || question.trim().length < 3}>
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Kirim</span>
              </Button>
            </form>
          </Surface>
        </div>
      </div>
    </AppShell>
  );
}
