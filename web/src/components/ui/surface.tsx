import type { HTMLAttributes } from "react";
import { cn } from "@/lib/format";

export function Surface({
  className,
  ...props
}: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        "rounded-lg border border-[var(--border)] bg-[var(--surface)] min-w-0",
        className,
      )}
      {...props}
    />
  );
}
