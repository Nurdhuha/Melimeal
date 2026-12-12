import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/format";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium border whitespace-nowrap shrink-0",
  {
    variants: {
      tone: {
        neutral:
          "bg-[var(--surface-subtle)] text-[var(--ink-muted)] border-[var(--border)]",
        teal:
          "bg-[var(--accent-soft)] text-[var(--accent)] border-[var(--accent)]/20",
        ok: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20",
        warn: "bg-amber-500/10 text-amber-800 dark:text-amber-300 border-amber-500/25",
        danger: "bg-red-500/10 text-red-700 dark:text-red-400 border-red-500/25",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ tone }), className)} {...props} />;
}
