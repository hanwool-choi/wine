"use client";
import type { ButtonHTMLAttributes, ReactNode } from "react";

/** White rounded group on the grey canvas, like an iOS inset-grouped section. */
export function Card({ children, className = "", ...rest }: { children: ReactNode; className?: string } & React.HTMLAttributes<HTMLElement>) {
  return (
    <section className={`rounded-[var(--radius-card)] bg-card ${className}`} {...rest}>
      {children}
    </section>
  );
}

export function CardTitle({ id, children, action }: { id?: string; children: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex items-center justify-between px-5 pt-5 pb-1">
      <h2 id={id} className="text-[19px] font-bold tracking-[-0.02em] text-g900">
        {children}
      </h2>
      {action}
    </div>
  );
}

type Tone = "primary" | "secondary" | "danger";
const TONES: Record<Tone, string> = {
  primary: "bg-accent text-white active:bg-accent-press",
  secondary: "bg-accent-soft text-accent",
  danger: "bg-wine-soft text-red",
};

export function Button({
  tone = "primary",
  size = "lg",
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { tone?: Tone; size?: "lg" | "md" | "sm" }) {
  const sz = size === "lg" ? "h-14 rounded-2xl text-[17px]" : size === "md" ? "h-12 rounded-[14px] text-[16px]" : "h-9 rounded-[10px] px-3.5 text-[14px]";
  return <button type="button" className={`press font-semibold disabled:opacity-40 ${sz} ${TONES[tone]} ${className}`} {...rest} />;
}

export function Chevron({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={`h-5 w-5 text-g400 ${className}`} fill="none" stroke="currentColor" strokeWidth="2" aria-hidden>
      <path d="M9 5l7 7-7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BackIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden>
      <path d="M15 5l-7 7 7 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Spinner({ className = "" }: { className?: string }) {
  return <span className={`inline-block h-4 w-4 animate-spin rounded-full border-2 border-g200 border-t-accent ${className}`} aria-hidden />;
}
