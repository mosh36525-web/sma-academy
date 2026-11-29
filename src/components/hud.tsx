"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { SITE_URL, type RStatus } from "@/lib/api";

export type Tone = "ok" | "wait" | "bad" | "sig";

const NAV = [
  { href: "/", label: "الرئيسية" },
  { href: "/coach", label: "المدرب" },
  { href: "/player", label: "اللاعب" },
  { href: "/admin", label: "الإدارة" },
];

/** تحميل بيانات مع تحديث دوري. مرّر دالة تحميل ثابتة معرّفة خارج المكوّن. */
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
        if (alive) { setData(d); setError(""); }
      } catch (e) {
        if (alive) setError(e instanceof Error ? e.message : "خطأ غير معروف");
      } finally {
        if (alive) setLoading(false);
      }
    };
    run();
    const id = setInterval(run, ms);
    return () => { alive = false; clearInterval(id); };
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

export function SystemBar() {
  const path = usePathname();
  const [api, setApi] = useState<"check" | "ok" | "down">("check");

  useEffect(() => {
    let alive = true;
    fetch("/api/callups", { cache: "no-store" })
      .then((r) => { if (alive) setApi(r.ok ? "ok" : "down"); })
      .catch(() => { if (alive) setApi("down"); });
    return () => { alive = false; };
  }, []);

  return (
    <header className="hud-top">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="hud-logo" aria-hidden>AA</span>
          <span className="leading-tight">
            <b className="block text-sm font-bold sm:text-base">Almadinah Academy</b>
            <span className="hud-dim text-xs">المدينة المنورة • حي الروابي</span>
          </span>
        </Link>

        <nav className="hud-nav hidden md:flex" aria-label="التنقل">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>
          ))}
        </nav>

        <Chip tone={api === "ok" ? "ok" : api === "down" ? "bad" : "wait"} live={api === "ok"}>
          {api === "ok" ? "متصل" : api === "down" ? "غير متاح" : "فحص"}
        </Chip>
      </div>

      <nav className="hud-nav flex border-t border-slate-800/70 px-4 py-1.5 md:hidden" aria-label="التنقل للموبايل">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="flex-1 justify-center" aria-current={path === n.href ? "page" : undefined}>
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="hud-foot">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <span>Almadinah Academy • المدينة المنورة — حي الروابي</span>
        <a href={SITE_URL} className="hud-num hover:text-emerald-400">almadinah-academy.vercel.app</a>
      </div>
    </footer>
  );
}

export function PageHead({ title, sub, aside }: { title: string; sub?: string; aside?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-bold md:text-3xl">{title}</h1>
        {sub && <p className="hud-dim mt-1 text-sm">{sub}</p>}
      </div>
      {aside}
    </div>
  );
}

export function Panel({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`hud-panel ${className}`}>
      {title && (
        <div className="hud-title">
          <span>{title}</span>
          {aside && <span className="hud-aside">{aside}</span>}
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
        <div className="hud-num text-3xl font-bold text-emerald-400">{value}%</div>
        <div className="hud-dim text-xs">{label}</div>
      </div>
    </div>
  );
}

export function SegBar({ c, d, p }: { c: number; d: number; p: number }) {
  const t = c + d + p || 1;
  return (
    <div className="hud-seg" role="img" aria-label={`مؤكد ${c} معتذر ${d} منتظر ${p}`}>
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
      {done ? "تم النسخ" : label}
    </button>
  );
}