"use client";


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

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, CheckCircle2, Clock, KeyRound, LogOut, MapPin, Shield, UserCheck, XCircle } from "lucide-react";
import { loadCallups, loadPlayers, respondToCallup, type Callup, type Player, type RStatus } from "@/lib/api";
import { AcademyEmblem, Chip, CopyButton, PageHead, Panel, StatusChip, useLive } from "@/components/hud";

const PLAYER_CODE_KEY = "sma_player_code_v1";

function parseMatchTarget(whenStr: string): number | null {
  if (!whenStr) return null;
  const cleaned = whenStr.replace(/[^\d/:-\sT]/g, " ").trim();
  const parsed = Date.parse(cleaned);
  if (!Number.isNaN(parsed)) return parsed;

  const timeMatch = whenStr.match(/\b(\d{1,2}):(\d{2})\b/);
  if (timeMatch) {
    const hours = Number(timeMatch[1]);
    const mins = Number(timeMatch[2]);
    if (hours >= 0 && hours <= 23 && mins >= 0 && mins <= 59) {
      const target = new Date();
      target.setHours(hours, mins, 0, 0);
      if (target.getTime() <= Date.now()) {
        target.setDate(target.getDate() + 1);
      }
      return target.getTime();
    }
  }
  return null;
}

function formatCountdown(targetMs: number | null, nowMs: number): string {
  if (!targetMs) return "تم تأكيد حضورك للماتش — في انتظار موعد اللقاء";
  const diff = targetMs - nowMs;
  if (diff <= 0) return "بدأ موعد الماتش الآن";
  const totalSec = Math.floor(diff / 1000);
  const days = Math.floor(totalSec / 86400);
  const hours = Math.floor((totalSec % 86400) / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return days > 0
    ? `${days}d : ${pad(hours)}h : ${pad(mins)}m : ${pad(secs)}s`
    : `${pad(hours)}h : ${pad(mins)}m : ${pad(secs)}s`;
}

function PlayerView() {
  const router = useRouter();
  const sp = useSearchParams();
  const urlCode = (sp.get("code") ?? "").trim();
  const [savedCode, setSavedCode] = useState("");
  const [remember_src_app_player_page_tsx, setRemember_src_app_player_page_tsx] = useState<boolean>(() => typeof window !== "undefined" && window.__SMA_REMEMBER__ ? window.__SMA_REMEMBER__.getRemember("src_app_player_page_tsx") : true);
  const activeRawCode = urlCode || savedCode;
  const code = activeRawCode.toLowerCase();
  const [input, setInput] = useState(activeRawCode);
  const [answeredIds, setAnsweredIds] = useState<Record<string, RStatus>>({});
  const [acceptedCallup, setAcceptedCallup] = useState<Callup | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [msg, setMsg] = useState("");
  const [testNoteStatus, setTestNoteStatus] = useState("");
  const players = useLive(loadPlayers, [] as Player[], 60000);
  const callups = useLive(loadCallups, [] as Callup[], 5000);

  useEffect(() => {
    try {
      if (window.__SMA_REMEMBER__ && window.__SMA_REMEMBER__.getRemember("src_app_player_page_tsx")) {
        const prevVal = window.__SMA_REMEMBER__.getSaved("src_app_player_page_tsx");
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
      const stored = (window.localStorage.getItem(PLAYER_CODE_KEY) || "").trim();
      if (stored) {
        setSavedCode(stored);
        if (!urlCode) {
          setInput(stored);
          router.replace(`/player?code=${encodeURIComponent(stored)}`);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, [router, urlCode]);

  useEffect(() => {
    if (urlCode) {
      setInput(urlCode);
      try {
        window.localStorage.setItem(PLAYER_CODE_KEY, urlCode);
      } catch {
        // ignore
      }
    }
  }, [urlCode]);

  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const player = code ? players.data.find((p) => p.code.toLowerCase() === code) : undefined;

  const visibleCallups = player
    ? callups.data.filter((c) => {
        if (c.closed) return false;
        if (answeredIds[c.id]) return false;
        const existingResp = c.responses.find((r) => r.code.toLowerCase() === code);
        if (existingResp && (existingResp.status === "confirmed" || existingResp.status === "declined")) {
          return false;
        }
        return c.responses.length === 0 || Boolean(existingResp);
      })
    : [];

  useEffect(() => {
    if (!acceptedCallup) return;
    const stillActive = callups.data.some((c) => c.id === acceptedCallup.id && !c.closed);
    if (!stillActive) {
      setAcceptedCallup(null);
    }
  }, [callups.data, acceptedCallup]);

  const latestStatus: RStatus | null = acceptedCallup
    ? "confirmed"
    : Object.values(answeredIds).at(-1) ?? null;


  async function sendTestNotification(targetCode: string) {
    setTestNoteStatus("جارٍ إرسال إشعار تجريبي...");
    try {
      const res = await fetch("/api/ntfy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: targetCode.toLowerCase(),
          title: "SMA Academy Test",
          message: `اختبار إشعارات اللاعب (${targetCode}) — القناة جاهزة لاستقبال الاستدعاءات والتقييمات`,
          url: typeof window !== "undefined" ? `${window.location.origin}/player?code=${encodeURIComponent(targetCode)}` : "",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        setTestNoteStatus(data?.error || "تعذر إرسال الإشعار التجريبي.");
        return;
      }
      setTestNoteStatus(`تم الإرسال إلى قناة ${targetCode} — تأكد من اشتراكك بنفس الكود في تطبيق ntfy.`);
    } catch {
      setTestNoteStatus("تعذر الاتصال بخدمة الإشعارات.");
    }
  }

  function submit(e: FormEvent) {
    e.preventDefault();
    const c = input.trim().toUpperCase();
    if (!c) return;
    try {
      window.localStorage.setItem(PLAYER_CODE_KEY, c);
    } catch {
      // ignore
    }
    setSavedCode(c);
    router.replace(`/player?code=${encodeURIComponent(c)}`);
  }

  function logoutPlayer() {
    try {
      window.localStorage.removeItem(PLAYER_CODE_KEY);
    } catch {
      // ignore
    }
    setSavedCode("");
    setInput("");
    setAcceptedCallup(null);
    setAnsweredIds({});
    router.replace("/player");
  }

  async function answer(c: Callup, status: RStatus, pcode: string) {
    setMsg("");
    setAnsweredIds((prev) => ({ ...prev, [c.id]: status }));
    if (status === "confirmed") {
      setAcceptedCallup(c);
    }
    try {
      await respondToCallup(c.id, pcode, status);
      callups.reload();
    } catch {
      setAnsweredIds((prev) => {
        const next = { ...prev };
        delete next[c.id];
        return next;
      });
      if (status === "confirmed") {
        setAcceptedCallup(null);
      }
      setMsg("تعذر حفظ ردك. حاول مرة أخرى.");
    }
  }

  const targetMs = acceptedCallup ? parseMatchTarget(acceptedCallup.when) : null;

  return (
    <>
      <PageHead
        title="بوابة اللاعب"
        sub="سجّل دخولك بكود اللاعب لعرض بطاقتك والرد على الاستدعاءات ومتابعة العداد التنازلي."
        aside={
          player ? (
            <button type="button" className="hud-btn" data-tone="bad" onClick={logoutPlayer}>
              <LogOut className="h-4 w-4" />
              <span>تغيير الكود</span>
            </button>
          ) : undefined
        }
      />

      {!player && (
        <div className="mx-auto max-w-lg">
          <Panel
            title="تسجيل دخول اللاعب"
            aside={
              <Chip tone="sig">
                <KeyRound className="h-3.5 w-3.5" />
                <span>PLAYER PASS</span>
              </Chip>
            }
            className="border-red-500/35"
          >
            <div className="mb-4 flex items-center gap-3.5 rounded-2xl border border-white/10 bg-black/45 p-3.5">
              <AcademyEmblem size="md" />
              <div>
                <div className="text-sm font-bold text-white">بطاقة عضوية اللاعب</div>
                <div className="hud-dim text-xs">أدخل كودك الخاص للوصول الفوري إلى استدعاءات الماتشات</div>
              </div>
            </div>

            <form onSubmit={submit} className="grid gap-4">
              <div>
                <label htmlFor="player-code-input" className="hud-dim mb-1.5 block text-xs font-semibold">
                  كود اللاعب
                </label>
                <input
                  id="player-code-input"
                  className="hud-input hud-num text-lg font-bold tracking-widest uppercase"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="مثال: SMA-104"
                  aria-label="كود اللاعب"
                  autoComplete="off"
                />
              </div>

              <label className="my-2 flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-semibold text-zinc-200">
          <input
            type="checkbox"
            checked={remember_src_app_player_page_tsx}
            onChange={(e) => {
              const checked = e.target.checked;
              setRemember_src_app_player_page_tsx(checked);
              const inp = document.querySelector('input[type="password"], input[type="text"]') as HTMLInputElement | null;
              window.__SMA_REMEMBER__?.set("src_app_player_page_tsx", inp?.value || "", checked);
            }}
            className="h-4 w-4 accent-red-500"
          />
          <span>تذكرني وحفظ الكود</span>
        </label>
        <button type="submit" className="hud-btn w-full justify-center" data-solid="">
                <UserCheck className="h-4 w-4" />
                <span>دخول بطاقة اللاعب</span>
              </button>
            </form>

            {code && (
              <p role="status" className={players.loading ? "hud-dim mt-3 text-xs" : "mt-3 text-xs font-semibold text-red-400"}>
                {players.loading ? "جارٍ التحقق من كود اللاعب..." : "الكود غير موجود. تحقق من الكود أو راجع المدرب."}
              </p>
            )}
          </Panel>
        </div>
      )}

      {player && (
        <div className="mx-auto grid max-w-2xl gap-5">
          <Panel className="border-red-500/35">
            <div className="pass-head">
              <span className="hud-num font-bold tracking-wider text-white" dir="ltr">
                ALMADINAH ACADEMY
              </span>
              <Chip tone="sig">
                <Shield className="h-3.5 w-3.5" />
                <span>OFFICIAL PLAYER PASS</span>
              </Chip>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AcademyEmblem size="md" />
                <div>
                  <div className="text-2xl font-bold text-white">{player.name}</div>
                  <div className="hud-dim mt-0.5 text-sm">المركز: {player.position}</div>
                </div>
              </div>

              <div className="text-end">
                <div className="hud-dim text-xs">كود اللاعب</div>
                <div className="pass-code hud-num">{player.code}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
              <CopyButton text={player.code} label="نسخ الكود" small />
              {latestStatus ? (
                <StatusChip status={latestStatus} />
              ) : visibleCallups[0] ? (
                <StatusChip status="pending" />
              ) : (
                <Chip>لا يوجد استدعاء نشط</Chip>
              )}
            </div>
          </Panel>


          <Panel
            title="إشعارات التطبيق (ntfy) بنفس كودك"
            aside={<Chip tone="sig">TOPIC: {player.code}</Chip>}
          >
            <p className="hud-dim text-sm leading-relaxed">
              افتح تطبيق <span className="hud-num font-bold text-white">ntfy</span> واشترك في قناة بنفس كودك بالظبط:{" "}
              <span className="hud-num font-bold text-red-400">{player.code}</span>. أي استدعاء أو إعلان أو تقييم جديد هيوصلك فوراً على جهازك.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <button
                type="button"
                className="hud-btn h-8 px-3 text-xs"
                onClick={() => sendTestNotification(player.code)}
              >
                <span>اختبار وصول الإشعار على كودي</span>
              </button>
              {testNoteStatus && (
                <span className="hud-dim text-xs" role="status">
                  {testNoteStatus}
                </span>
              )}
            </div>
          </Panel>

          <Panel
            title="تقييم المدرب وسبب التقييم"
            aside={<Chip tone="ok">EVALUATION</Chip>}
          >
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl border border-white/10 bg-black/40 p-2.5 transition hover:border-white/25">
                <div className="hud-dim text-xs">فني</div>
                <div className="hud-num mt-1 text-lg font-bold text-white">
                  {Number((player as unknown as Record<string, unknown>).technical_rating ?? (player as unknown as Record<string, unknown>).technicalRating ?? 0)}/10
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-red-500/80 transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, Number((player as unknown as Record<string, unknown>).technical_rating ?? (player as unknown as Record<string, unknown>).technicalRating ?? 0) * 10))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/40 p-2.5 transition hover:border-white/25">
                <div className="hud-dim text-xs">بدني</div>
                <div className="hud-num mt-1 text-lg font-bold text-white">
                  {Number((player as unknown as Record<string, unknown>).physical_rating ?? (player as unknown as Record<string, unknown>).physicalRating ?? 0)}/10
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-emerald-400/80 transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, Number((player as unknown as Record<string, unknown>).physical_rating ?? (player as unknown as Record<string, unknown>).physicalRating ?? 0) * 10))}%`,
                    }}
                  />
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-black/40 p-2.5 transition hover:border-white/25">
                <div className="hud-dim text-xs">انضباط</div>
                <div className="hud-num mt-1 text-lg font-bold text-white">
                  {Number((player as unknown as Record<string, unknown>).discipline_rating ?? (player as unknown as Record<string, unknown>).disciplineRating ?? 0)}/10
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                  <div
                    className="h-full rounded-full bg-amber-400/80 transition-all duration-300"
                    style={{
                      width: `${Math.max(0, Math.min(100, Number((player as unknown as Record<string, unknown>).discipline_rating ?? (player as unknown as Record<string, unknown>).disciplineRating ?? 0) * 10))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
            <div className="mt-3 rounded-xl border border-white/10 bg-black/35 p-3">
              <div className="hud-dim text-xs font-semibold">سبب التقييم وملاحظات المدرب</div>
              <p className="mt-1 text-sm leading-relaxed text-white">
                {String((player as unknown as Record<string, unknown>).coach_notes ?? (player as unknown as Record<string, unknown>).coachNotes ?? "").trim() ||
                  "لا يوجد سبب تقييم مسجل بعد — سيظهر هنا فور إضافة المدرب للتقييم بعد التمرين."}
              </p>
            </div>
          </Panel>


          <Panel
            title="المتوسط العام وحالة الاشتراك"
            aside={<Chip tone="sig">EVALUATION SUMMARY</Chip>}
          >
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-white/10 bg-black/40 p-3">
                <div className="hud-dim text-xs">المتوسط العام للتقييم</div>
                <div className="hud-num mt-1 text-2xl font-bold text-white">
                  {(
                    (Number((player as unknown as Record<string, unknown>).technical_rating ?? (player as unknown as Record<string, unknown>).technicalRating ?? 0) +
                      Number((player as unknown as Record<string, unknown>).physical_rating ?? (player as unknown as Record<string, unknown>).physicalRating ?? 0) +
                      Number((player as unknown as Record<string, unknown>).discipline_rating ?? (player as unknown as Record<string, unknown>).disciplineRating ?? 0)) /
                    3
                  ).toFixed(1)}
                  <span className="text-xs font-normal text-zinc-400"> / 10</span>
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-black/40 p-3 transition hover:border-white/25">
                <div className="flex items-center justify-between gap-2">
                  <div className="hud-dim text-xs">حالة الاشتراك</div>
                  <Chip
                    tone={
                      String((player as unknown as Record<string, unknown>).subscription_status ?? (player as unknown as Record<string, unknown>).subscriptionStatus ?? "نشط").includes("منتهي") ||
                      String((player as unknown as Record<string, unknown>).subscription_status ?? (player as unknown as Record<string, unknown>).subscriptionStatus ?? "نشط").includes("موقوف")
                        ? "wait"
                        : "ok"
                    }
                  >
                    {String((player as unknown as Record<string, unknown>).subscription_status ?? (player as unknown as Record<string, unknown>).subscriptionStatus ?? "نشط")}
                  </Chip>
                </div>
                {String((player as unknown as Record<string, unknown>).subscription_until ?? (player as unknown as Record<string, unknown>).subscriptionUntil ?? "").trim() ? (
                  <div className="hud-dim hud-num mt-2 text-xs">
                    ساري حتى: <strong className="text-white">{String((player as unknown as Record<string, unknown>).subscription_until ?? (player as unknown as Record<string, unknown>).subscriptionUntil ?? "")}</strong>
                  </div>
                ) : (
                  <div className="hud-dim mt-2 text-xs">الحساب مفعل وجاهز للتدريبات</div>
                )}
              </div>
            </div>
            {/* PLAYER_COACH_NOTE_CARD */}
            {(String((player as unknown as Record<string, unknown>).evaluation_note ?? (player as unknown as Record<string, unknown>).evaluationNote ?? (player as unknown as Record<string, unknown>).notes ?? "").trim() ||
              String((player as unknown as Record<string, unknown>).updated_at ?? (player as unknown as Record<string, unknown>).updatedAt ?? "").trim()) && (
              <div className="mt-3 rounded-xl border border-white/10 bg-black/35 p-3 text-xs">
                {String((player as unknown as Record<string, unknown>).evaluation_note ?? (player as unknown as Record<string, unknown>).evaluationNote ?? (player as unknown as Record<string, unknown>).notes ?? "").trim() && (
                  <div className="leading-relaxed text-zinc-200">
                    <span className="hud-dim ml-1.5 font-semibold">توجيه المدرب:</span>
                    {String((player as unknown as Record<string, unknown>).evaluation_note ?? (player as unknown as Record<string, unknown>).evaluationNote ?? (player as unknown as Record<string, unknown>).notes ?? "")}
                  </div>
                )}
                {String((player as unknown as Record<string, unknown>).updated_at ?? (player as unknown as Record<string, unknown>).updatedAt ?? "").trim() && (
                  <div className="hud-dim hud-num mt-1.5 text-[11px]">
                    آخر تحديث: {String((player as unknown as Record<string, unknown>).updated_at ?? (player as unknown as Record<string, unknown>).updatedAt ?? "")}
                  </div>
                )}
              </div>
            )}
          </Panel>

          {acceptedCallup && !acceptedCallup.closed && (
            <Panel
              title={`العداد التنازلي للماتش: ${acceptedCallup.title}`}
              aside={<Chip tone="ok" live>تم التأكيد</Chip>}
              className="border-emerald-500/35"
            >
              <div className="flex flex-col items-center justify-center rounded-2xl border border-red-500/25 bg-black/50 px-4 py-5 text-center">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs text-zinc-400">
                  <Clock className="h-4 w-4 text-red-400" />
                  <span>الوقت المتبقي على موعد الاستدعاء</span>
                </div>
                <div className="hud-num text-3xl font-bold tracking-wider text-white sm:text-4xl">
                  {formatCountdown(targetMs, nowMs)}
                </div>
                {acceptedCallup.when && (
                  <div className="hud-dim mt-2 text-xs">
                    الموعد: <span className="hud-num">{acceptedCallup.when}</span>
                    {acceptedCallup.location ? ` • ${acceptedCallup.location}` : ""}
                  </div>
                )}
              </div>
            </Panel>
          )}

          {visibleCallups.map((c) => (
            <Panel key={c.id} title={c.title} aside={<StatusChip status="pending" />}>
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

              {c.message && <p className="hud-dim mb-4 text-sm leading-relaxed">{c.message}</p>}

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  className="hud-btn"
                  data-tone="ok"
                  data-solid=""
                  onClick={() => answer(c, "confirmed", player.code)}
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>تأكيد الحضور</span>
                </button>
                <button
                  type="button"
                  className="hud-btn"
                  data-tone="bad"
                  data-solid=""
                  onClick={() => answer(c, "declined", player.code)}
                >
                  <XCircle className="h-4 w-4" />
                  <span>اعتذار</span>
                </button>
              </div>
            </Panel>
          ))}

          {!acceptedCallup && visibleCallups.length === 0 && (
            <Panel>
              <p className="hud-dim text-sm">
                لا توجد استدعاءات نشطة بانتظار ردك حالياً.
              </p>
            </Panel>
          )}

          {msg && (
            <p role="alert" className="text-sm font-medium text-red-400">
              {msg}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export default function PlayerPage() {
  return (
    <Suspense fallback={<p className="hud-dim text-sm">جارٍ التحميل...</p>}>
      <PlayerView />
    </Suspense>
  );
}