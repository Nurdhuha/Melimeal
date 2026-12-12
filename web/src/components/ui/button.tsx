import { cva, type VariantProps } from "class-variance-authority";
import type { ButtonHTMLAttributes } from "react";
import { cn } from "@/lib/format";

const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ink)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg)] disabled:opacity-45 disabled:pointer-events-none select-none min-h-[40px]",
  {
    variants: {
      variant: {
        primary:
          "bg-[var(--cta)] text-[var(--cta-ink)] hover:bg-[var(--cta-hover)]",
        secondary:
          "border border-[var(--border)] bg-transparent text-[var(--ink)] hover:bg-[var(--surface-subtle)]",
        outline:
          "border border-transparent text-[var(--ink-muted)] hover:text-[var(--ink)] hover:bg-[var(--surface-subtle)]",
        danger:
          "bg-[#a62626] text-white hover:bg-[#8a1f1f]",
      },
      size: {
        sm: "px-3 py-1.5 text-xs min-h-[34px]",
        md: "px-4 py-2 text-sm",
        lg: "px-5 py-2.5 text-sm min-h-[44px]",
      },
    },
    defaultVariants: {
      variant: "primary",
      size: "md",
    },
  },
);

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {}

export function Button({ className, variant, size, children, ...props }: ButtonProps) {
  return (
    <button className={cn(buttonVariants({ variant, size }), className)} {...props}>
      <span className="min-w-0 truncate inline-flex items-center gap-2">{children}</span>
    </button>
  );
}
