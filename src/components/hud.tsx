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
  const [push, setPush] = useState("—");
  const [clock, setClock] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/callups", { cache: "no-store" })
      .then((r) => { if (alive) setApi(r.ok ? "ok" : "down"); })
      .catch(() => { if (alive) setApi("down"); });
    if (typeof Notification === "undefined") setPush("غير مدعومة");
    else setPush(Notification.permission === "granted" ? "مفعّلة" : Notification.permission === "denied" ? "محظورة" : "غير مفعّلة");
    const tick = () =>
      setClock(new Date().toLocaleTimeString("ar-SA-u-nu-latn", { hour: "2-digit", minute: "2-digit", timeZone: "Asia/Riyadh" }));
    tick();
    const id = setInterval(tick, 30000);
    return () => { alive = false; clearInterval(id); };
  }, []);

  return (
    <header className="hud-top">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
        <Link href="/" className="flex items-center gap-3">
          <span className="hud-logo" aria-hidden>AA</span>
          <span className="leading-tight">
            <b className="hud-num block text-base">Almadinah Academy</b>
            <span className="hud-dim text-xs">المدينة المنورة • حي الروابي</span>
          </span>
        </Link>
        <nav className="hud-nav order-3 w-full md:order-none md:w-auto md:flex-1" aria-label="التنقل">
          {NAV.map((n) => (
            <Link key={n.href} href={n.href} aria-current={path === n.href ? "page" : undefined}>{n.label}</Link>
          ))}
        </nav>
        <div className="ms-auto flex flex-wrap items-center gap-2">
          <Chip tone={api === "ok" ? "ok" : api === "down" ? "bad" : "wait"} live={api === "ok"}>
            {api === "ok" ? "المنظومة متصلة" : api === "down" ? "المنظومة غير متاحة" : "جارٍ الفحص"}
          </Chip>
          <Chip tone={push === "مفعّلة" ? "ok" : "wait"}>التنبيهات: {push}</Chip>
          {clock && <span className="hud-chip"><span className="hud-num">{clock}</span></span>}
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="hud-foot">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-4">
        <span>Almadinah Academy • المدينة المنورة • حي الروابي</span>
        <a href={SITE_URL} className="hud-num">almadinah-academy.vercel.app</a>
      </div>
    </footer>
  );
}

export function PageHead({ title, sub, aside }: { title: string; sub?: string; aside?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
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
        <div className="hud-num text-4xl font-bold">{value}%</div>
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