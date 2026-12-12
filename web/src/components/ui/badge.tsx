import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";
import { cn } from "@/lib/format";

const badgeVariants = cva(
  "inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0",
  {
    variants: {
      tone: {
        neutral: "text-[var(--ink-muted)]",
        teal: "text-[var(--accent)]",
        ok: "text-[var(--status-ok)]",
        warn: "text-[var(--status-warn)]",
        danger: "text-[var(--status-danger)]",
      },
    },
    defaultVariants: {
      tone: "neutral",
    },
  },
);

const DOT_COLORS: Record<NonNullable<BadgeProps["tone"]>, string> = {
  neutral: "bg-[var(--ink-muted)]/60",
  teal: "bg-[var(--accent)]",
  ok: "bg-[var(--status-ok)]",
  warn: "bg-[var(--status-warn)]",
  danger: "bg-[var(--status-danger)]",
};

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export function Badge({ className, tone = "neutral", children, ...props }: BadgeProps) {
  const safeTone = tone ?? "neutral";
  return (
    <span className={cn(badgeVariants({ tone: safeTone }), className)} {...props}>
      <span className={cn("h-1.5 w-1.5 rounded-full shrink-0", DOT_COLORS[safeTone])} aria-hidden="true" />
      <span>{children}</span>
    </span>
  );
}
