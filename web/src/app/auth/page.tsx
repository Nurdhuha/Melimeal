"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Surface } from "@/components/ui/surface";
import { api, ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/format";

export default function AuthPage() {
  const router = useRouter();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [usernameOrEmail, setUsernameOrEmail] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setLoading(true);

    try {
      const user =
        mode === "login"
          ? await api.login({ username_or_email: usernameOrEmail, password })
          : await api.register({
              username,
              email,
              full_name: fullName,
              password,
            });
      router.push(user.has_profile ? "/dashboard" : "/assessment");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setErrorMsg(err.message);
      } else {
        setErrorMsg("Gagal terhubung ke server API. Pastikan backend berjalan di port 8000.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <AppShell user={null}>
      <div className="mx-auto max-w-md py-6 sm:py-10">
        <Surface className="p-6 sm:p-7 space-y-6">
          <div className="space-y-1.5">
            <h1 className="text-xl font-bold tracking-tight text-[var(--ink)]">
              {mode === "login" ? "Masuk ke Akun Pasien" : "Daftar Akun Melimeal"}
            </h1>
            <p className="text-sm text-[var(--ink-muted)]">
              {mode === "login"
                ? "Akses blueprint metabolik, rencana menu harian, dan catatan glukosa Anda."
                : "Buat akun aman untuk menyimpan profil klinis dan rekomendasi diet pribadi."}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] p-1">
            {(["login", "register"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => {
                  setMode(tab);
                  setErrorMsg(null);
                }}
                className={cn(
                  "rounded-md py-2 text-xs font-semibold transition-all cursor-pointer",
                  mode === tab
                    ? "bg-[var(--surface)] text-[var(--ink)] shadow-xs"
                    : "text-[var(--ink-muted)] hover:text-[var(--ink)]",
                )}
              >
                {tab === "login" ? "Masuk" : "Daftar Baru"}
              </button>
            ))}
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="rounded-lg border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              {errorMsg}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "login" ? (
              <div className="space-y-1.5">
                <label className="block text-xs font-medium text-[var(--ink)]" htmlFor="login-id">
                  Username atau Email
                </label>
                <Input
                  id="login-id"
                  required
                  value={usernameOrEmail}
                  onChange={(e) => setUsernameOrEmail(e.target.value)}
                  placeholder="contoh: budisantoso"
                  autoComplete="username"
                />
              </div>
            ) : (
              <>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-[var(--ink)]" htmlFor="reg-name">
                    Nama Lengkap
                  </label>
                  <Input
                    id="reg-name"
                    required
                    minLength={2}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Budi Santoso"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--ink)]" htmlFor="reg-user">
                      Username
                    </label>
                    <Input
                      id="reg-user"
                      required
                      minLength={3}
                      value={username}
                      onChange={(e) => setUsername(e.target.value.toLowerCase())}
                      placeholder="budisantoso"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="block text-xs font-medium text-[var(--ink)]" htmlFor="reg-email">
                      Email
                    </label>
                    <Input
                      id="reg-email"
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="budi@email.com"
                    />
                  </div>
                </div>
              </>
            )}

            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-[var(--ink)]" htmlFor="auth-password">
                Kata Sandi
              </label>
              <Input
                id="auth-password"
                type="password"
                required
                minLength={mode === "register" ? 8 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "register" ? "Minimal 8 karakter" : "Masukkan kata sandi"}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
              />
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading
                ? "Memproses..."
                : mode === "login"
                  ? "Masuk ke Dashboard"
                  : "Buat Akun & Lanjut Pengkajian"}
            </Button>
          </form>
        </Surface>
      </div>
    </AppShell>
  );
}
