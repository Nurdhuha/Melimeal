"use client";

import Link from "next/link";
import { AlertOctagon, ArrowRight, Loader2, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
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
        setProfile(null);
        setMessages([]);
      }}
    >
      <div className="space-y-10">
        <header className="space-y-2 border-b border-[var(--border)] pb-6">
          <h1 className="font-serif text-3xl sm:text-4xl font-normal tracking-tight text-[var(--ink)]">
            Tanya gizi diabetes
          </h1>
          <p className="text-sm text-[var(--ink-muted)] max-w-xl">
            Pilih salah satu pertanyaan cepat atau tuliskan pertanyaan seputar porsi, buah, dan gula darah.
          </p>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
          {/* Context & Quick Questions */}
          <aside className="lg:col-span-4 space-y-8 min-w-0">
            <section className="space-y-4">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[var(--border)]">
                <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)]">
                  Profil gizi aktif
                </h2>
                {profile && <Badge tone="ok">Tersinkron</Badge>}
              </div>
              {profile ? (
                <dl className="divide-y divide-[var(--border)] text-xs">
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">Kondisi</dt>
                    <dd className="font-medium text-right text-[var(--ink)]">{profile.diabetes_type}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">Target kalori</dt>
                    <dd className="font-mono tabular-nums font-medium text-[var(--accent)]">
                      {formatInt(profile.assessment.energy.target_kcal)} kkal
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)]">BB ideal</dt>
                    <dd className="font-mono tabular-nums text-[var(--ink)]">
                      {formatNumber(profile.assessment.anthropometry.bbi_kg, 1)} kg
                    </dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)] shrink-0">Komorbid</dt>
                    <dd className="text-right text-[var(--ink)]">{profile.comorbidities.join(", ")}</dd>
                  </div>
                  <div className="py-2.5 flex justify-between gap-2">
                    <dt className="text-[var(--ink-muted)] shrink-0">Pantangan</dt>
                    <dd className="text-right text-[var(--ink)]">{profile.allergies.join(", ")}</dd>
                  </div>
                </dl>
              ) : (
                <div className="space-y-3">
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    Anda belum mengisi profil tubuh. Jawaban tetap memakai panduan umum PERKENI, atau isi profil agar lebih personal.
                  </p>
                  <Link href="/assessment" className="inline-block">
                    <Button variant="secondary" size="sm">
                      <span>Isi profil gizi</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Button>
                  </Link>
                </div>
              )}
            </section>

            <section className="space-y-3">
              <h2 className="text-xs font-medium uppercase tracking-wider text-[var(--ink-muted)] pb-2 border-b border-[var(--border)]">
                Pertanyaan populer
              </h2>
              <div className="divide-y divide-[var(--border)]">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={sending}
                    onClick={() => sendQuestion(q)}
                    className="w-full text-left py-3 text-xs text-[var(--ink-muted)] hover:text-[var(--ink)] transition-colors cursor-pointer flex items-start justify-between gap-2 group disabled:opacity-50"
                  >
                    <span className="leading-relaxed">{q}</span>
                    <ArrowRight className="h-3.5 w-3.5 mt-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity text-[var(--ink)]" />
                  </button>
                ))}
              </div>
            </section>
          </aside>

          {/* Chat Workspace */}
          <section className="lg:col-span-8 lg:border-l lg:border-[var(--border)] lg:pl-10 flex flex-col min-h-[460px] min-w-0">
            <div className="flex-1 pb-6 space-y-6">
              {messages.length === 0 ? (
                <div className="py-12 space-y-2.5 max-w-md">
                  <p className="font-serif text-xl text-[var(--ink)]">
                    Mulai diskusi seputar makanan & gula darah
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    Tanyakan soal porsi nasi, buah aman, camilan sore, aturan hipoglikemia, atau
                    pantangan saat hipertensi dan gangguan ginjal.
                  </p>
                </div>
              ) : (
                messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={
                      msg.role === "user"
                        ? "ml-auto max-w-[85%] rounded-lg bg-[var(--cta)] text-[var(--cta-ink)] px-4 py-3 text-sm"
                        : "mr-auto max-w-full border-l-2 border-[var(--border-strong)] pl-4 py-1 text-sm space-y-3"
                    }
                  >
                    {msg.red_flag_detected && (
                      <div className="flex items-center gap-2 text-xs font-medium text-red-700 dark:text-red-400">
                        <AlertOctagon className="h-4 w-4 shrink-0" />
                        <span>Deteksi tanda bahaya medis — segera hubungi dokter atau IGD</span>
                      </div>
                    )}
                    <div className="whitespace-pre-line leading-relaxed text-[13.5px] break-words">
                      <FormattedText text={msg.content} />
                    </div>
                    {msg.citations.length > 0 && (
                      <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-2 border-t border-[var(--border)]">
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
              <div className="mb-3 border-l-2 border-red-600 pl-3 py-1 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}

            <form
              onSubmit={handleSubmit}
              className="border-t border-[var(--border)] pt-4 flex items-center gap-2.5"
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
          </section>
        </div>
      </div>
    </AppShell>
  );
}
