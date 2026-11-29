"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BellRing, Lock, LogOut, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { loadAdminStats, loadPlayers, playerLink, sendNtfy, SITE_URL, type AdminStats, type Player } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Stat, useLive } from "@/components/hud";

const ADMIN_AUTH_KEY = "sma_admin_auth_v1";
const DEFAULT_ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "").trim().toUpperCase();

const EMPTY: AdminStats = {
  counts: { players: null, trials: null, gallery: null, admins: null, activeCallups: null },
  health: [],
};

function AdminDashboardContent({ onLogout }: { onLogout: () => void }) {
  const stats = useLive(loadAdminStats, EMPTY, 30000);
  const players = useLive(loadPlayers, [] as Player[], 60000);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [perm, setPerm] = useState("—");

  useEffect(() => {
    if (typeof Notification === "undefined") setPerm("N/A");
    else if (Notification.permission === "granted") setPerm("ON");
    else if (Notification.permission === "denied") setPerm("BLOCKED");
    else setPerm("OFF");
  }, []);

  const filtered = players.data.filter((p) => {
    const s = q.trim().toLowerCase();
    return !s || p.name.toLowerCase().includes(s) || p.code.toLowerCase().includes(s) || p.position.toLowerCase().includes(s);
  });

  async function testNtfy() {
    setNote("");
    try {
      await sendNtfy({
        title: "اختبار تنبيهات الأكاديمية",
        message: `اختبار مباشر من لوحة الإدارة — ${SITE_URL}`,
      });
      setNote("تم إرسال تنبيه الاختبار بنجاح");
    } catch {
      setNote("تعذر إرسال تنبيه الاختبار. تحقق من /api/ntfy.");
    }
  }

  return (
    <>
      <PageHead
        title="لوحة الإدارة"
        sub="متابعة إحصاءات النظام، حالة المسارات، والبحث السريع عن اللاعبين وأكوادهم."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="hud-btn"
              onClick={() => {
                stats.reload();
                players.reload();
              }}
            >
              <RefreshCw className="h-4 w-4" />
              <span>تحديث البيانات</span>
            </button>
            <button type="button" className="hud-btn" data-tone="bad" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span>خروج من الإدارة</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="اللاعبون" value={stats.data.counts.players ?? "—"} tone="sig" />
        <Stat label="الاستدعاءات النشطة" value={stats.data.counts.activeCallups ?? "—"} tone="ok" />
        <Stat label="الاختبارات" value={stats.data.counts.trials ?? "—"} tone="wait" />
        <Stat label="المعرض" value={stats.data.counts.gallery ?? "—"} />
        <Stat label="المشرفون" value={stats.data.counts.admins ?? "—"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <Panel
          title="حالة الواجهات والتنبيهات"
          aside={<Chip tone="sig">Push: {perm}</Chip>}
        >
          <div className="grid gap-2">
            {stats.data.health.map((h) => (
              <div key={h.path} className="hud-row">
                <span className="hud-num text-xs text-zinc-200" dir="ltr">
                  {h.path}
                </span>
                <Chip tone={h.ok ? "ok" : "bad"}>{h.ok ? "متصل" : "خطأ"}</Chip>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="hud-btn" data-tone="wait" onClick={testNtfy}>
              <BellRing className="h-4 w-4" />
              <span>اختبار ntfy</span>
            </button>
            {note && (
              <span className="hud-dim text-xs" role="status">
                {note}
              </span>
            )}
          </div>
        </Panel>

        <Panel
          title="دليل اللاعبين والروابط"
          aside={<Chip tone="ok">{filtered.length} لاعب</Chip>}
        >
          <div className="mb-3">
            <label htmlFor="admin-player-search" className="sr-only">
              بحث عن لاعب
            </label>
            <div className="relative flex items-center">
              <Search className="hud-dim pointer-events-none absolute start-3 h-4 w-4" />
              <input
                id="admin-player-search"
                className="hud-input ps-9 text-sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ابحث بالاسم أو الكود أو المركز..."
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto">
            {filtered.map((p, idx) => (
              <div key={`${p.id}-${idx}`} className="hud-row">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{p.name}</div>
                  <div className="hud-dim text-xs">
                    {p.position} • <span className="hud-num">{p.code}</span>
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  {p.code && <CopyButton text={p.code} label="الكود" small />}
                  {p.code && <CopyButton text={playerLink(p.code)} label="الرابط" small />}
                </div>
              </div>
            ))}
            {!players.loading && filtered.length === 0 && (
              <p className="hud-dim py-4 text-center text-xs">لا توجد نتائج مطابقة.</p>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}

export default function AdminPage() {
  const [authorized, setAuthorized] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    try {
      const saved = window.sessionStorage.getItem(ADMIN_AUTH_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as { ok?: boolean };
        if (parsed?.ok) {
          setAuthorized(true);
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    const cleaned = pinInput.trim().toUpperCase();
    if (!cleaned) {
      setAuthError("أدخل رمز دخول الإدارة أولاً.");
      return;
    }

    setChecking(true);
    setAuthError("");

    try {
      let matched = false;
      try {
        const res = await fetch("/api/admins", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.admins) ? data.admins : Array.isArray(data) ? data : [];
          matched = list.some(
            (row: any) =>
              String(row?.access_code ?? row?.accessCode ?? row?.code ?? row?.pin ?? "")
                .trim()
                .toUpperCase() === cleaned
          );
        }
      } catch {
        // fallback to env pin if admins endpoint is unavailable
      }

      if (!matched && DEFAULT_ADMIN_PIN && cleaned === DEFAULT_ADMIN_PIN) {
        matched = true;
      }

      if (!matched) {
        setAuthError("رمز دخول الإدارة غير صحيح.");
        setChecking(false);
        return;
      }

      try {
        window.sessionStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ok: true }));
      } catch {
        // ignore
      }

      setAuthorized(true);
    } finally {
      setChecking(false);
    }
  }

  function handleAdminLogout() {
    try {
      window.sessionStorage.removeItem(ADMIN_AUTH_KEY);
    } catch {
      // ignore
    }
    setAuthorized(false);
    setPinInput("");
  }

  if (!authorized) {
    return (
      <>
        <PageHead
          title="دخول الإدارة"
          sub="أدخل رمز الوصول الإداري لفتح لوحة التحكم ومتابعة حالة المنظومة واللاعبين."
        />

        <div className="mx-auto max-w-md">
          <Panel
            title="تسجيل دخول الإدارة"
            aside={
              <Chip tone="sig">
                <Lock className="h-3.5 w-3.5" />
                <span>ADMIN AUTH</span>
              </Chip>
            }
          >
            <form onSubmit={handleAdminLogin} className="grid gap-4">
              <div>
                <label htmlFor="admin-pin-input" className="hud-dim mb-1.5 block text-xs font-semibold">
                  رمز دخول الإدارة
                </label>
                <input
                  id="admin-pin-input"
                  type="password"
                  className="hud-input hud-num text-lg font-bold tracking-widest"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="أدخل رمز الإدارة"
                  autoComplete="off"
                />
              </div>

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-400">
                  {authError}
                </p>
              )}

              <button type="submit" className="hud-btn w-full justify-center" data-solid="" disabled={checking}>
                <ShieldCheck className="h-4 w-4" />
                <span>{checking ? "جارٍ التحقق..." : "دخول لوحة الإدارة"}</span>
              </button>
            </form>
          </Panel>
        </div>
      </>
    );
  }

  return <AdminDashboardContent onLogout={handleAdminLogout} />;
}