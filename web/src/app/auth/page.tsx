"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Loader2 } from "lucide-react";
import { useEffect } from "react";
import { AppShell } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Surface } from "@/components/ui/surface";

export default function AuthRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/assessment");
  }, [router]);

  return (
    <AppShell user={null}>
      <div className="py-12 max-w-md mx-auto">
        <Surface className="p-6 text-center space-y-4">
          <div className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-soft)] text-[var(--accent)] mx-auto">
            <Loader2 className="h-5 w-5 animate-spin" />
          </div>
          <div className="space-y-1">
            <h1 className="text-lg font-semibold text-[var(--ink)]">
              Tanpa Perlu Login
            </h1>
            <p className="text-sm text-[var(--ink-muted)]">
              Melimeal sekarang langsung terbuka untuk semua orang tanpa akun atau kata sandi.
            </p>
          </div>
          <Link href="/assessment" className="inline-block">
            <Button>
              <span>Lanjut ke Kalkulator Gizi</span>
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
        </Surface>
      </div>
    </AppShell>
  );
}
