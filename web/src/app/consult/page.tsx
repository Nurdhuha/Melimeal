"use client";

import { AlertOctagon, Loader2, Send } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { formatInt, formatNumber } from "@/lib/format";
import type { ConsultMessageDTO, ProfileResponse } from "@/lib/types";
import { useRequireAuth } from "@/lib/useAuth";

const QUICK_PROMPTS = [
  "Berapa porsi karbohidrat yang aman untuk saya per makan utama?",
  "Apakah nasi merah lebih baik dibanding nasi putih untuk diabetes?",
  "Buah apa yang aman dan buah apa yang sebaiknya dibatasi?",
  "Bagaimana cara mencegah hipoglikemia dan apa itu Aturan 15-15?",
  "Bagaimana pengaturan garam natrium untuk komorbid hipertensi?",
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
  const { user, loading: authLoading } = useRequireAuth();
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
            Asisten Edukasi Gizi Klinis
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-[var(--ink)]">
            Konsultasi Gizi Berbasis Konteks Pasien
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Patient Context & Quick Questions */}
          <div className="lg:col-span-4 space-y-4">
            <Surface className="p-4 space-y-3">
              <h2 className="text-xs font-mono uppercase tracking-wider text-[var(--ink-muted)]">
                Konteks Klinis Aktif
              </h2>
              {profile ? (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Tipe DM</span>
                    <span className="font-medium">{profile.diabetes_type}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Target Energi</span>
                    <span className="font-mono tabular-nums font-semibold text-[var(--accent)]">
                      {formatInt(profile.assessment.energy.target_kcal)} kkal
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">BBI Broca</span>
                    <span className="font-mono tabular-nums">
                      {formatNumber(profile.assessment.anthropometry.bbi_kg, 1)} kg
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Komorbiditas</span>
                    <span className="text-right">{profile.comorbidities.join(", ")}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-[var(--ink-muted)]">Pantangan</span>
                    <span className="text-right">{profile.allergies.join(", ")}</span>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-[var(--ink-muted)]">
                  Profil klinis belum diisi. Jawaban menggunakan panduan umum PERKENI.
                </p>
              )}
            </Surface>

            <Surface className="p-4 space-y-2.5">
              <p className="text-xs font-semibold text-[var(--ink)]">Pertanyaan Klinis Umum</p>
              <div className="space-y-1.5">
                {QUICK_PROMPTS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => sendQuestion(q)}
                    className="w-full text-left rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)]/50 px-3 py-2 text-xs text-[var(--ink)] hover:border-[var(--accent)] transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </Surface>
          </div>

          {/* Chat Workspace */}
          <Surface className="lg:col-span-8 flex flex-col min-h-[460px]">
            <div className="flex-1 p-5 space-y-4">
              {messages.length === 0 ? (
                <div className="py-12 text-center space-y-2 max-w-md mx-auto">
                  <p className="text-sm font-semibold text-[var(--ink)]">
                    Tanyakan kebutuhan gizi diabetes Anda
                  </p>
                  <p className="text-xs text-[var(--ink-muted)] leading-relaxed">
                    Jawaban disesuaikan dengan target kalori, komorbiditas, obat, dan pantangan Anda
                    dengan rujukan pedoman PERKENI, TKPI/DBMP Kemenkes RI, dan ADA.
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
                        <span>Deteksi Tanda Bahaya Medis</span>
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
                  <span>Menyusun rujukan klinis...</span>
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
                placeholder="Tulis pertanyaan gizi atau gula darah Anda..."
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
