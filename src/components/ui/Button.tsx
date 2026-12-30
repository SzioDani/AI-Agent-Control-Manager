"use client";

import { forwardRef, type ButtonHTMLAttributes } from "react";
import { haptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "outline";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm";

const variants: Record<Variant, string> = {
  primary:
    "bg-neon-cyan text-ink-950 hover:bg-[#3ddcf3] active:bg-[#67e9f8] shadow-glow-cyan font-medium",
  secondary:
    "bg-ink-800 text-fog-50 border border-line hover:bg-ink-700 hover:border-line-strong active:text-neon-cyan",
  ghost: "bg-transparent text-fog-300 hover:bg-ink-800 hover:text-fog-50 active:text-neon-cyan",
  danger: "bg-transparent text-fog-400 hover:bg-neon-rose/10 hover:text-neon-rose active:text-neon-rose",
  outline:
    "bg-transparent border border-line-strong text-fog-50 hover:border-neon-cyan/60 hover:text-neon-cyan active:text-neon-cyan",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] rounded-md gap-1.5",
  md: "h-10 px-4 text-sm rounded-lg gap-2",
  lg: "h-12 px-5 text-[15px] rounded-xl gap-2",
  icon: "h-10 w-10 rounded-lg",
  "icon-sm": "h-8 w-8 rounded-md",
};

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
}

/** Pulsante con feedback tattile: pressione in scala, cambio colore, vibrazione dove disponibile. */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "secondary", size = "md", className, onPointerDown, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      onPointerDown={(event) => {
        haptic();
        onPointerDown?.(event);
      }}
      className={cn(
        "press press-lg inline-flex select-none items-center justify-center whitespace-nowrap disabled:pointer-events-none disabled:opacity-40",
        variants[variant],
        sizes[size],
        className,
      )}
      {...rest}
    />
  );
});

export function IconButton({
  label,
  className,
  size = "icon",
  active = false,
  ...rest
}: ButtonProps & { label: string; active?: boolean }) {
  return (
    <Button
      variant={active ? "outline" : "ghost"}
      size={size}
      aria-label={label}
      title={label}
      className={className}
      {...rest}
    />
  );
}
