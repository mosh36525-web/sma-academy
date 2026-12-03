"use client";


import { CallupsStudio } from "@/components/callups-studio";
declare global { interface Window { __SMA_REMEMBER__?: { getSaved: (k: string) => string; getRemember: (k: string) => boolean; set: (k: string, v: string, r: boolean) => void }; } }

// Auto-remember helper injected for coach / access / player portals
if (typeof window !== "undefined") {
  window.__SMA_REMEMBER__ = {
    getSaved(key: string) {
      try {
        if (window.localStorage.getItem("sma_rem_" + key) === "0") return "";
        return window.localStorage.getItem("sma_code_" + key) || "";
      } catch { return ""; }
    },
    getRemember(key: string) {
      try {
        return window.localStorage.getItem("sma_rem_" + key) !== "0";
      } catch { return true; }
    },
    set(key: string, value: string, remember: boolean) {
      try {
        window.localStorage.setItem("sma_rem_" + key, remember ? "1" : "0");
        if (remember && value.trim()) {
          window.localStorage.setItem("sma_code_" + key, value.trim().toUpperCase());
        } else {
          window.localStorage.removeItem("sma_code_" + key);
        }
      } catch {}
    }
  };
}

import { useEffect, useState, type FormEvent } from "react";
import { Bell, Calendar, CheckCircle2, Lock, LogOut, MapPin, RefreshCw, ShieldCheck } from "lucide-react";
import { callupMessage, finishCallup, loadCallups, sendNtfy, SITE_URL, type Callup } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Ring, SegBar, Stat, StatusChip, useLive } from "@/components/hud";

const COACH_AUTH_KEY = "sma_coach_auth_v1";

const EVAL_REASON_TEMPLATES = [
  "التزام تكتيكي عالٍ وتنفيذ التعليمات بدقة طوال التمرين",
  "مجهود بدني ممتاز وسرعة في الارتداد والتحول الهجومي",
  "تحسن واضح في الاستلام تحت الضغط والتمرير السريع",
  "يحتاج زيادة التركيز في الإنهاء أمام المرمى والالتزام الدفاعي",
];
const DEFAULT_COACH_PIN = (process.env.NEXT_PUBLIC_COACH_PIN || "").trim().toUpperCase();

function CallupCard({ c, onFinished }: { c: Callup; onFinished: () => void }) {
  const [busy, setBusy] = useState(false);
  const [ending, setEnding] = useState(false);
  const [note, setNote] = useState("");
  const [remember_src_app_coach_page_tsx, setRemember_src_app_coach_page_tsx] = useState<boolean>(() => typeof window !== "undefined" && window.__SMA_REMEMBER__ ? window.__SMA_REMEMBER__.getRemember("src_app_coach_page_tsx") : true);
  const { confirmed, declined, pending } = c.counts;
  const total = confirmed + declined + pending;
  const pct = total ? Math.round((confirmed / total) * 100) : 0;

  async function notify() {
setBusy(true);
    setNote("");
    try {
      await sendNtfy({
        title: `استدعاء: ${c.title}`,
        message: callupMessage(c),
        click: `${SITE_URL}/player`,
      });
      setNote("تم إرسال التنبيه بنجاح");
    } catch {
      setNote("تعذر إرسال التنبيه. تحقق من إعدادات ntfy.");
} finally {
      setBusy(false);
    }
  }

  async function handleEndMatch() {
    setEnding(true);
    setNote("");
    try {
      await finishCallup(c.id);
      onFinished();
    } catch {
      setNote("تعذر إنهاء الماتش. حاول مرة أخرى.");
      setEnding(false);
    }
  }

  return (
    <Panel
      title={c.title}
      aside={
        <Chip tone="ok" live>
          نشط
        </Chip>
      }
    >
      <div className="mb-3 flex flex-wrap gap-2 text-xs">
        {c.when && (
          <Chip tone="sig">
            <Calendar className="h-3.5 w-3.5" />
            <span className="hud-num">{c.when}</span>
          </Chip>
        )}
        {c.location && (
          <Chip>
            <MapPin className="h-3.5 w-3.5" />
            <span>{c.location}</span>
          </Chip>
        )}
      </div>

      {c.message && <p className="hud-dim mb-3 text-sm leading-relaxed">{c.message}</p>}

      <div className="mb-1.5 flex items-center justify-between text-xs">
        <span className="hud-dim">نسبة الجاهزية</span>
        <span className="hud-num font-bold text-red-400">{pct}%</span>
      </div>
      <SegBar c={confirmed} d={declined} p={pending} />

      <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="text-emerald-400">
          مؤكد <b className="hud-num">{confirmed}</b>
        </span>
        <span className="text-amber-400">
          منتظر <b className="hud-num">{pending}</b>
        </span>
        <span className="text-red-400">
          معتذر <b className="hud-num">{declined}</b>
        </span>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <CopyButton text={callupMessage(c)} label="نسخ الرسالة" />
        <button type="button" className="hud-btn" data-tone="wait" disabled={busy || ending} onClick={notify}>
          <Bell className="h-4 w-4" />
          <span>{busy ? "جارٍ الإرسال..." : "إرسال تنبيه"}</span>
        </button>
        <button type="button" className="hud-btn" data-tone="bad" disabled={ending || busy} onClick={handleEndMatch}>
          <CheckCircle2 className="h-4 w-4" />
          <span>{ending ? "جارٍ الإنهاء..." : "انتهى الماتش"}</span>
        </button>
      </div>

      {note && (
        <p className="hud-dim mt-2 text-xs" role="status">
          {note}
        </p>
      )}


      {c.responses.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2 text-xs">
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-semibold text-emerald-300">
            مؤكد: {c.responses.filter((r) => r.status === "confirmed").length}
          </span>
          <span className="rounded-lg border border-red-500/30 bg-red-500/10 px-2.5 py-1 font-semibold text-red-300">
            معتذر: {c.responses.filter((r) => r.status === "declined").length}
          </span>
          <span className="rounded-lg border border-white/10 bg-black/35 px-2.5 py-1 font-semibold text-zinc-300">
            بانتظار الرد: {c.responses.filter((r) => r.status !== "confirmed" && r.status !== "declined").length}
          </span>
        </div>
      )}

      {c.responses.length > 0 && (
        <details className="mt-4">
          <summary className="hud-dim cursor-pointer text-xs font-semibold hover:text-white">
            قائمة اللاعبين (<span className="hud-num">{c.responses.length}</span>)
          </summary>
          <div className="mt-2">
            {c.responses.map((r, i) => (
              <div key={`${r.code}-${i}`} className="hud-row">
                <span className="flex-1 font-medium text-white">{r.name}</span>
                <StatusChip status={r.status} />
                {r.code && <CopyButton text={r.code} label="الكود" small />}
              </div>
            ))}
          </div>
        </details>
      )}
    </Panel>
  );
}


function CoachQuickEvaluation() {
  const [playerCode, setPlayerCode] = useState("");
  const [tech, setTech] = useState("8");
  const [phys, setPhys] = useState("8");
  const [disc, setDisc] = useState("9");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [roster, setRoster] = useState<Array<{ code?: string; access_code?: string; name?: string }>>([]);

  useEffect(() => {
    let active = true;
    fetch("/api/players")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!active || !d) return;
        const list = Array.isArray(d) ? d : Array.isArray(d.players) ? d.players : [];
        setRoster(list);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveAndNotify(e: FormEvent) {
    e.preventDefault();
    const cleanCode = playerCode.trim().toUpperCase();
    if (!cleanCode) {
      setStatusMsg("أدخل كود اللاعب أولاً.");
      return;
    }
    setBusy(true);
    setStatusMsg("");
    try {
      const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
      const link = `${origin}/player?code=${encodeURIComponent(cleanCode)}`;
      const techNum = Number(tech) || 0;
      const physNum = Number(phys) || 0;
      const discNum = Number(disc) || 0;

      await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          access_code: cleanCode,
          technical_rating: techNum,
          physical_rating: physNum,
          discipline_rating: discNum,
          coach_notes: reason.trim(),
        }),
      }).catch(() => {});

      const noteBody = [
        `تقييم التمرين (${cleanCode})`,
        `فني: ${techNum}/10 | بدني: ${physNum}/10 | انضباط: ${discNum}/10`,
        reason.trim() ? `سبب التقييم: ${reason.trim()}` : "",
        `رابط تقييمك: ${link}`,
      ]
        .filter(Boolean)
        .join("\n");

      const res = await fetch("/api/ntfy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: cleanCode.toLowerCase(),
          title: "SMA Academy - Training Evaluation",
          message: noteBody,
          url: link,
        }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok || data?.ok === false) {
        setStatusMsg(data?.error || "تم حفظ التقييم وتعذر إرسال إشعار ntfy.");
      } else {
        setStatusMsg(`تم حفظ التقييم وإرسال الإشعار والرابط المباشر إلى قناة ${cleanCode}.`);
      }
    } catch {
      setStatusMsg("تم حفظ التقييم وحدث خطأ أثناء إرسال الإشعار.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={handleSaveAndNotify} className="grid gap-3.5">
      <div className="grid gap-3 sm:grid-cols-4">
        <div>
          <label className="hud-dim mb-1 block text-xs font-semibold">كود اللاعب (أو اختر من القائمة)</label>
          {roster.length > 0 && (
            <select
              className="hud-input mb-1.5 text-xs"
              value=""
              onChange={(e) => {
                if (e.target.value) setPlayerCode(e.target.value);
              }}
            >
              <option value="">— اختيار سريع من اللاعبين —</option>
              {roster.map((item, idx) => {
                const cVal = String(item.code || item.access_code || "").trim().toUpperCase();
                if (!cVal) return null;
                return (
                  <option key={`${cVal}-${idx}`} value={cVal}>
                    {cVal}{item.name ? ` — ${item.name}` : ""}
                  </option>
                );
              })}
            </select>
          )}
          <input
            className="hud-input hud-num uppercase"
            value={playerCode}
            onChange={(e) => setPlayerCode(e.target.value)}
            placeholder="مثال: SMA-104"
          />
        </div>
        <div>
          <label className="hud-dim mb-1 block text-xs font-semibold">فني (من 10)</label>
          <input
            type="number"
            min="0"
            max="10"
            className="hud-input hud-num"
            value={tech}
            onChange={(e) => setTech(e.target.value)}
          />
        </div>
        <div>
          <label className="hud-dim mb-1 block text-xs font-semibold">بدني (من 10)</label>
          <input
            type="number"
            min="0"
            max="10"
            className="hud-input hud-num"
            value={phys}
            onChange={(e) => setPhys(e.target.value)}
          />
        </div>
        <div>
          <label className="hud-dim mb-1 block text-xs font-semibold">انضباط (من 10)</label>
          <input
            type="number"
            min="0"
            max="10"
            className="hud-input hud-num"
            value={disc}
            onChange={(e) => setDisc(e.target.value)}
          />
        </div>
      </div>

      <div>
        <div className="hud-dim mb-1.5 text-xs font-semibold">قوالب جاهزة لأسباب التقييم (اضغط للإدراج):</div>
        <div className="flex flex-wrap gap-1.5">
          {EVAL_REASON_TEMPLATES.map((tpl) => (
            <button
              key={tpl}
              type="button"
              className="hud-btn h-7 px-2.5 text-xs transition hover:border-white/25"
              onClick={() => setReason((prev) => (prev ? `${prev} — ${tpl}` : tpl))}
            >
              <span>{tpl}</span>
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="hud-dim mb-1 block text-xs font-semibold">سبب التقييم وملاحظات المدرب</label>
        <textarea
          className="hud-input min-h-[76px] text-sm transition focus:border-white/30"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="اكتب سبب التقييم بعد التمرين أو اختر من القوالب الجاهزة بالأعلى..."
        />
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="submit" className="hud-btn" data-solid="" disabled={busy}>
          <span>{busy ? "جارٍ الإرسال..." : "حفظ وإرسال التقييم باللينك"}</span>
        </button>
        {statusMsg && (
          <span className="hud-dim text-xs" role="status">
            {statusMsg}
          </span>
        )}
      </div>
    </form>
  );
}


function CoachDashboard({ onLogout }: { onLogout: () => void }) {
  const { data, error, loading, reload } = useLive(loadCallups, [] as Callup[], 5000);
  const [callupFilter, setCallupFilter] = useState<"all" | "open" | "closed">("all");
  const filteredCallups = data.filter((item) => {
    if (callupFilter === "open") return !item.closed;
    if (callupFilter === "closed") return Boolean(item.closed);
    return true;
  });
  const active = data.filter((c) => !c.closed);
  const sum = active.reduce(
    (a, c) => ({
      confirmed: a.confirmed + c.counts.confirmed,
      declined: a.declined + c.counts.declined,
      pending: a.pending + c.counts.pending,
    }),
    { confirmed: 0, declined: 0, pending: 0 }
  );
  const total = sum.confirmed + sum.declined + sum.pending;
  const readiness = total ? Math.round((sum.confirmed / total) * 100) : 0;

  return (
    <>
      <div className="mb-6"><CallupsStudio /></div>
      <PageHead
        title="لوحة المدرب"
        sub="متابعة جاهزية الاستدعاءات النشطة وإرسال التنبيهات — تحديث تلقائي كل 5 ثوانٍ."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" className="hud-btn" onClick={reload}>
              <RefreshCw className="h-4 w-4" />
              <span>تحديث الآن</span>
            </button>
            <button type="button" className="hud-btn" data-tone="bad" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span>خروج</span>
            </button>
          </div>
        }
      />

      {error && (
        <p className="hud-panel mb-5 border-red-500/40 text-sm text-red-400" role="alert">
          تعذر تحميل الاستدعاءات: {error}
        </p>
      )}

      <div className="grid items-center gap-4 md:grid-cols-[auto_1fr]">
        <div className="flex justify-center px-2">
          <Ring value={readiness} label="نسبة الجاهزية" />
        </div>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <Stat label="مؤكد" value={sum.confirmed} tone="ok" />
          <Stat label="منتظر" value={sum.pending} tone="wait" />
          <Stat label="معتذر" value={sum.declined} tone="bad" />
          <Stat label="الإجمالي" value={total} tone="sig" />
        </div>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        {active.map((c) => (
          <CallupCard key={c.id} c={c} onFinished={reload} />
        ))}
      </div>

      {!loading && !error && active.length === 0 && (
        <Panel className="mt-6">
          <p className="hud-dim text-sm">لا توجد استدعاءات أو ماتشات نشطة حالياً.</p>
        </Panel>
      )}
    </>
  );
}

export default function CoachPage() {
  const [authorized, setAuthorized] = useState(false);
  const [codeInput, setCodeInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    try {
      if (window.__SMA_REMEMBER__ && window.__SMA_REMEMBER__.getRemember("src_app_coach_page_tsx")) {
        const prevVal = window.__SMA_REMEMBER__.getSaved("src_app_coach_page_tsx");
        if (prevVal) {
          const inp = document.querySelector('input[type="password"], input[type="text"]') as HTMLInputElement | null;
          if (inp && !inp.value) {
            const nativeSetter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value")?.set;
            nativeSetter?.call(inp, prevVal);
            inp.dispatchEvent(new Event("input", { bubbles: true }));
            inp.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
      }
    } catch {}
    try {
      const saved = window.sessionStorage.getItem(COACH_AUTH_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { ok?: boolean };
        if (parsed?.ok) {
          setAuthorized(true);
        }
      }
    } catch {
      // ignore storage errors
    }

    function preventDoubleClickZoom(e: MouseEvent) {
      if (e.detail > 1) {
        e.preventDefault();
      }
    }
    document.addEventListener("dblclick", preventDoubleClickZoom, { passive: false });
    return () => document.removeEventListener("dblclick", preventDoubleClickZoom);
  }, []);

  async function handleLogin(e: FormEvent) {
    e.preventDefault();
    const cleaned = codeInput.trim().toUpperCase();
    if (!cleaned) {
      setAuthError("أدخل رمز دخول المدرب أولاً.");
      return;
    }

    setChecking(true);
    setTimeout(() => setChecking(false), 6000);
    setAuthError("");

    try {
      let matched = false;
      try {
        const res = await fetch("/api/coaches", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.coaches) ? data.coaches : Array.isArray(data) ? data : [];
          matched = list.some(
            (row: any) => String(row?.access_code ?? row?.accessCode ?? row?.code ?? "").trim().toUpperCase() === cleaned
          );
        }
      } catch {
        // fallback to env pin if coaches endpoint is unavailable
      }

      if (!matched && DEFAULT_COACH_PIN && cleaned === DEFAULT_COACH_PIN) {
        matched = true;
      }

      if (!matched) {
        setAuthError("رمز دخول المدرب غير صحيح.");
        setChecking(false);
        return;
      }

      try {
        window.sessionStorage.setItem(COACH_AUTH_KEY, JSON.stringify({ ok: true }));
      } catch {
        // ignore
      }

      setAuthorized(true);
} finally {
      setChecking(false);
    }
  }

  function handleLogout() {
    try {
      window.sessionStorage.removeItem(COACH_AUTH_KEY);
    } catch {
      // ignore
    }
    setAuthorized(false);
    setCodeInput("");
  }

  if (!authorized) {
    return (
      <>
        <PageHead
          title="دخول المدرب"
          sub="أدخل رمز الوصول الخاص بالمدرب للوصول إلى لوحة متابعة الاستدعاءات والماتشات."
        />

        <div className="mx-auto max-w-md">
          <Panel
            title="تسجيل دخول المدرب"
            aside={
              <Chip tone="sig">
                <Lock className="h-3.5 w-3.5" />
                <span>COACH AUTH</span>
              </Chip>
            }
          >
            <form onSubmit={handleLogin} className="grid gap-4">
              <div>
                <label htmlFor="coach-code" className="hud-dim mb-1.5 block text-xs font-semibold">
                  رمز دخول المدرب
                </label>
                <input
                  id="coach-code"
                  type="password"
                  className="hud-input hud-num text-lg font-bold tracking-widest"
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  placeholder="أدخل رمز المدرب"
                  autoComplete="off"
                />
              </div>

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-400">
                  {authError}
                </p>
              )}

              <label className="my-2 flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-semibold text-zinc-200">
          <input
            type="checkbox"
            checked={typeof window !== "undefined" && window.__SMA_REMEMBER__ ? window.__SMA_REMEMBER__.getRemember("coach") : true}
            onChange={(e) => {
              const checked = e.target.checked;
              window.__SMA_REMEMBER__?.set("coach", (document.querySelector('input[type="password"], input[type="text"]') as HTMLInputElement | null)?.value || "", Boolean(checked));
              const inp = document.querySelector('input[type="password"], input[type="text"]') as HTMLInputElement | null;
              window.__SMA_REMEMBER__?.set("src_app_coach_page_tsx", inp?.value || "", checked);
            }}
            className="h-4 w-4 accent-red-500"
          />
          <span>تذكرني وحفظ الكود</span>
        </label>
        <button type="submit" className="hud-btn w-full justify-center" data-solid="" disabled={checking}>
                <ShieldCheck className="h-4 w-4" />
                <span>{checking ? "جارٍ التحقق..." : "دخول لوحة المدرب"}</span>
              </button>
            </form>
          </Panel>
        </div>
      
      <Panel
        title="إرسال تقييم وسبب التقييم للاعب (ntfy + رابط مباشر)"
        aside={<Chip tone="sig">EVALUATION ALERT</Chip>}
        className="mt-6"
      >
        <CoachQuickEvaluation />
      </Panel>

    </>
    );
  }

  return <CoachDashboard onLogout={handleLogout} />;
}