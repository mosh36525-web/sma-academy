"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Check, Copy, Home, Shield, Trophy, UserCheck } from "lucide-react";
import { SITE_URL, type RStatus } from "@/lib/api";

export type Tone = "ok" | "wait" | "bad" | "sig";

const NAV = [
  { href: "/", label: "الرئيسية", icon: Home },
  { href: "/coach", label: "المدرب", icon: Trophy },
  { href: "/player", label: "اللاعب", icon: UserCheck },
  { href: "/admin", label: "الإدارة", icon: Shield },
];

export function useLive<T>(loader: () => Promise<T>, initial: T, ms = 20000) {
  const [data, setData] = useState<T>(initial);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    let alive = true;
    const run = async () => {
      try {
        const d = await loader();
        if (alive) {
          setData(d);
          setError("");
        }
      } catch (e) {
        if (alive) {
          const msg =
            e instanceof Error && e.name === "AbortError"
              ? "انتهت مهلة تحميل البيانات، حاول التحديث"
              : e instanceof Error
                ? e.message
                : "تعذر تحميل البيانات";
          setError(msg);
        }
      } finally {
        if (alive) setLoading(false);
      }
    };
    run();
    const id = setInterval(run, ms);
    return () => {
      alive = false;
      clearInterval(id);
    };
  }, [loader, ms, tick]);
  const reload = useCallback(() => setTick((t) => t + 1), []);
  return { data, error, loading, reload };
}

export function Chip({ tone, live, children }: { tone?: Tone; live?: boolean; children: ReactNode }) {
  return (
    <span className="hud-chip" data-tone={tone} data-live={live ? "true" : undefined}>
      {tone && <i aria-hidden />}
      {children}
    </span>
  );
}

const STATUS: Record<RStatus, { label: string; tone: Tone }> = {
  confirmed: { label: "مؤكد", tone: "ok" },
  declined: { label: "معتذر", tone: "bad" },
  pending: { label: "منتظر", tone: "wait" },
};

export function StatusChip({ status }: { status: RStatus }) {
  return <Chip tone={STATUS[status].tone}>{STATUS[status].label}</Chip>;
}

export function AcademyEmblem({ size = "md" }: { size?: "sm" | "md" | "lg" }) {
  const [imgError, setImgError] = useState(false);

  const dims =
    size === "sm"
      ? "h-8 w-8"
      : size === "lg"
        ? "h-20 w-20 sm:h-24 sm:w-24"
        : "h-12 w-12";

  if (!imgError) {
    return (
      <span
        className={`inline-flex shrink-0 items-center justify-center overflow-visible select-none ${dims}`}
        aria-label="شعار أكاديمية المدينة الرياضية"
      >
        <img
          src="/logo.png"
          alt="أكاديمية المدينة الرياضية"
          onError={() => setImgError(true)}
          className="h-full w-full object-contain drop-shadow-[0_2px_6px_rgba(0,0,0,0.45)]"
          loading="eager"
          decoding="async"
        />
      </span>
    );
  }

  const box =
    size === "sm" ? "h-8 w-8 text-xs" : size === "lg" ? "h-14 w-14 text-xl" : "h-10 w-10 text-sm";
  return (
    <div className={`hud-logo ${box}`} aria-hidden="true">
      <span className="hud-num tracking-wider text-red-400">AA</span>
    </div>
  );
}

export function SystemBar() {
  const path = usePathname();
  const [api, setApi] = useState<"check" | "ok" | "down">("check");

  useEffect(() => {
    let alive = true;
    fetch("/api/callups", { cache: "no-store" })
      .then((r) => {
        if (alive) setApi(r.ok ? "ok" : "down");
      })
      .catch(() => {
        if (alive) setApi("down");
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <header className="hud-top">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-3">
          <AcademyEmblem size="sm" />
          <div className="leading-tight">
            <div className="hud-num text-sm font-bold text-white sm:text-base" dir="ltr">
              ALMADINAH ACADEMY
            </div>
            <div className="hud-dim text-[11px]">المدينة المنورة • حي الروابي</div>
          </div>
        </Link>

        <nav className="hud-nav hidden md:flex" aria-label="التنقل الرئيسي">
          {NAV.map((n) => {
            const Icon = n.icon;
            return (
              <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>
                <Icon className="h-4 w-4" />
                <span>{n.label}</span>
              </Link>
            );
          })}
        </nav>

        <Chip tone={api === "ok" ? "ok" : api === "down" ? "bad" : "wait"} live={api === "ok"}>
          {api === "ok" ? "LIVE" : api === "down" ? "OFFLINE" : "SYNC"}
        </Chip>
      </div>

      <nav className="hud-nav flex border-t border-white/10 px-3 py-1.5 md:hidden" aria-label="التنقل للموبايل">
        {NAV.map((n) => {
          const Icon = n.icon;
          return (
            <Link key={n.href} href={n.href} className="flex-1 justify-center text-xs" aria-current={path === n.href ? "page" : undefined}>
              <Icon className="h-3.5 w-3.5" />
              <span>{n.label}</span>
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="hud-foot">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-6">
        <span>ALMADINAH ACADEMY • المدينة المنورة — حي الروابي</span>
        <a href={SITE_URL} className="hud-num hover:text-red-400">
          almadinah-academy.vercel.app
        </a>
      </div>
    </footer>
  );
}

export function PageHead({ title, sub, aside }: { title: string; sub?: string; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold text-white sm:text-3xl">{title}</h1>
        {sub && <p className="hud-dim mt-1 text-sm">{sub}</p>}
      </div>
      {aside}
    </div>
  );
}

export function Panel({
  title,
  aside,
  children,
  className = "",
}: {
  title?: string;
  aside?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`hud-panel ${className}`}>
      {title && (
        <div className="hud-title">
          <span>{title}</span>
          {aside && <span>{aside}</span>}
        </div>
      )}
      {children}
    </section>
  );
}

export function Stat({ label, value, tone }: { label: string; value: ReactNode; tone?: Tone }) {
  return (
    <div className="hud-panel hud-stat" data-tone={tone}>
      <div className="hud-stat-label">{label}</div>
      <div className="hud-num hud-stat-val">{value}</div>
    </div>
  );
}

export function Ring({ value, label }: { value: number; label: string }) {
  return (
    <div className="hud-ring" style={{ "--p": value } as CSSProperties} role="img" aria-label={`${label} ${value}%`}>
      <div className="text-center">
        <div className="hud-num text-3xl font-bold text-white">{value}%</div>
        <div className="hud-dim text-xs">{label}</div>
      </div>
    </div>
  );
}

export function SegBar({ c, d, p }: { c: number; d: number; p: number }) {
  const t = c + d + p || 1;
  return (
    <div className="hud-seg" role="img" aria-label={`مؤكد ${c} منتظر ${p} معتذر ${d}`}>
      <i className="seg-ok" style={{ width: `${(c / t) * 100}%` }} />
      <i className="seg-wait" style={{ width: `${(p / t) * 100}%` }} />
      <i className="seg-bad" style={{ width: `${(d / t) * 100}%` }} />
    </div>
  );
}

export function CopyButton({ text, label = "نسخ", small }: { text: string; label?: string; small?: boolean }) {
  const [done, setDone] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setDone(true);
      setTimeout(() => setDone(false), 1600);
    } catch {
      window.prompt("انسخ النص:", text);
    }
  }
  return (
    <button type="button" className="hud-btn" data-small={small ? "" : undefined} onClick={copy}>
      {done ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
      <span>{done ? "تم النسخ" : label}</span>
    </button>
  );
}