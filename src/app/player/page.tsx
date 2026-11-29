"use client";

import MatchCountdownBar from "@/components/MatchCountdownBar";
import React, { useEffect, useRef, useState } from "react";
import PwaStatusBar from "../../components/PwaStatusBar";
import {
  Award,
  Bell,
  ArrowRight,
  CheckCircle2,
  XCircle,
} from "lucide-react";
import {
  MatchCallup,
  PlayerRecord,
  loadCallups,
  saveCallup,
  loadPlayers,
  savePlayers,
} from "@/lib/academyStore";

function resolvePlayerTopic(p: any, fallbackCode?: string): string {
  const raw = String(
    p?.ntfyTopic ||
      p?.ntfy_topic ||
      p?.accessCode ||
      p?.access_code ||
      p?.code ||
      fallbackCode ||
      p?.id ||
      "sma-2006"
  ).trim();
  const cleaned = raw
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  const base = cleaned || "sma-2006";
  return base.startsWith("sma-") ? base : `sma-player-${base}`;
}

export default function PlayerPage() {
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [callups, setCallups] = useState<MatchCallup[]>([]);
  const [codeInput, setCodeInput] = useState<string>("");
  useEffect(() => {
    if (typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    const qCode = String(params.get("code") || "").trim();
    if (qCode) {
      setCodeInput(qCode);
    }
  }, []);
  const [unlocked, setUnlocked] = useState<boolean>(false);
  const [codeError, setCodeError] = useState<string>("");
  const [rememberMe, setRememberMe] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [toastMsg, setToastMsg] = useState<string>("");
  const [activeAlertBanner, setActiveAlertBanner] = useState<{ title: string; body: string } | null>(null);
  const [nowTick, setNowTick] = useState<number>(0);
  useEffect(() => {
    setNowTick(Date.now());
    const t = setInterval(() => setNowTick(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const [pushNotice, setPushNotice] = useState<string>("");
  const [notifPermission, setNotifPermission] = useState<string>(
    typeof window !== "undefined" && "Notification" in window ? Notification.permission : "default"
  );
  const seenCallupIdsRef = useRef<Set<string>>(new Set());

  const playAlertTone = async () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      if (ctx.state === "suspended") {
        await ctx.resume();
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(880, now);
      osc.frequency.setValueAtTime(1174.66, now + 0.14);
      gain.gain.setValueAtTime(0.25, now);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.32);
    } catch {
      // ignore audio error
    }
  };

    const buildCallupRemainingText = (c: MatchCallup, refNow: number) => {
    const rawDateStr = String(c.matchDate || "").trim();
    const rawTimeStr = String(c.matchTime || c.gatheringTime || "").trim();
    const combinedCandidate = rawTimeStr ? `${rawDateStr} ${rawTimeStr}` : rawDateStr;
    const parsedTarget = Date.parse(combinedCandidate);
    if (Number.isNaN(parsedTarget)) {
      return rawDateStr ? `الموعد: ${rawDateStr}${rawTimeStr ? ` • ${rawTimeStr}` : ""}` : "موعد المباراة قريب";
    }
    const baseNow = refNow > 0 ? refNow : Date.now();
    const diffMs = parsedTarget - baseNow;
    if (diffMs <= 0) {
      return "بدأ موعد المباراة أو انتهى وقتها";
    }
    const totalSec = Math.floor(diffMs / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    if (days > 0) {
      return `فاضل على الماتش: ${days}ي ${hours}س ${mins}د ${secs}ث`;
    }
    return `فاضل على الماتش: ${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  };

  const notifyPlayerCallup = (title: string, body: string) => {
    void playAlertTone();
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(title, {
          body,
          icon: "/logo.png",
          tag: "sma-callup-countdown",
          requireInteraction: true,
        } as NotificationOptions);
      } catch {
        // ignore
      }
    }
  };

    const urlBase64ToUint8Array = (base64String: string): Uint8Array => {
    const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
    const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
    const rawData = window.atob(base64);
    const outputArray = new Uint8Array(rawData.length);
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i);
    }
    return outputArray;
  };

  const subscribePlayerToPush = async (currentPlayerId?: string) => {
    try {
      if (typeof window === "undefined") return false;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        setPushNotice("المتصفح الحالي لا يدعم إشعارات Push.");
        return false;
      }
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        setPushNotice("مفتاح NEXT_PUBLIC_VAPID_PUBLIC_KEY غير مضبوط في التطبيق.");
        return false;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      if (!reg || !reg.pushManager) {
        setPushNotice("تعذر الوصول إلى PushManager في المتصفح.");
        return false;
      }

      const existingSub = await reg.pushManager.getSubscription();
      const subscription =
        existingSub ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource,
        }));

      const targetPid = currentPlayerId || player?.id || selectedId || "";
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "subscribe",
          playerId: targetPid,
          subscription: subscription.toJSON(),
        }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.ok) {
        setPushNotice(`تم ربط الجهاز بإشعارات الاستدعاء بنجاح (المشتركون: ${data.subscribersCount ?? 1}) ✓`);
        setTimeout(() => setPushNotice(""), 3500);
        return true;
      }
      setPushNotice(data?.error || "تعذر حفظ اشتراك الإشعارات على السيرفر.");
      return false;
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "خطأ أثناء تفعيل إشعارات Push.";
      setPushNotice(msg);
      return false;
    }
  };

    const requestAndSubscribePush = async (targetPlayerId?: string) => {
    if (typeof window === "undefined") return false;
    if (!("Notification" in window)) {
      setPushNotice("المتصفح الحالي لا يدعم الإشعارات.");
      return false;
    }
    const perm = Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      return await subscribePlayerToPush(targetPlayerId);
    }
    if (perm === "denied") {
      setPushNotice("إذن الإشعارات مرفوض في المتصفح؛ فعّله من إعدادات الموقع.");
    }
    return false;
  };
const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      void subscribePlayerToPush(player?.id);
      const activeC = callups.find((item) => !item.expired && (player ? (item.selectedPlayerIds ?? item.playerIds ?? []).map((x) => String(x).trim()).includes(String(player.id).trim()) : false));
      if (activeC) {
        notifyPlayerCallup(`استدعاء: ${activeC.matchTitle || activeC.opponent || "مباراة"}`, `${buildCallupRemainingText(activeC, Date.now())} • الملعب: ${activeC.location || activeC.venue || "ملعب الأكاديمية"}`);
      } else {
        notifyPlayerCallup("تم تفعيل إشعارات أكاديمية SMA", "ستصلك تنبيهات فورية عند إرسال أي استدعاء جديد.");
      }
    }
  };
  const [tilt, setTilt] = useState<{ rx: number; ry: number }>({ rx: 0, ry: 0 });

  useEffect(() => {
    let active = true;
    (async () => {
      const [loaded, loadedCallups] = await Promise.all([
        loadPlayers(),
        loadCallups(),
      ]);
      if (!active) return;
      setPlayers(loaded);
      setLoading(false);
      setCallups(loadedCallups);

      const savedCode =
        typeof window !== "undefined"
          ? (localStorage.getItem("sma_player_code") || "").trim().toUpperCase()
          : "";
      if (savedCode) {
        setCodeInput(savedCode);
        const match = loaded.find(
          (p) => (p.accessCode || "").trim().toUpperCase() === savedCode
        );
        if (match) {
          setSelectedId(match.id);
          setUnlocked(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCodeLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = codeInput.trim().toUpperCase();
    if (!clean) {
      setCodeError("من فضلك أدخل كود اللاعب.");
      return;
    }
    const match = players.find(
      (p) => (p.accessCode || "").trim().toUpperCase() === clean
    );
    if (!match) {
      setCodeError("الكود غير صحيح، تأكد من الكود مع إدارة الأكاديمية.");
      return;
    }
    setCodeError("");
    setSelectedId(match.id);
    setUnlocked(true);
    if (typeof window !== "undefined") {
      if (rememberMe) { localStorage.setItem("sma_player_code", clean); } else { localStorage.removeItem("sma_player_code"); }
    }
    void requestAndSubscribePush(match.id);
  };

  const handleLogoutCode = () => {
    setUnlocked(false);
    setCodeError("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("sma_player_code");
    }
  };

  const player = players.find((p) => p.id === selectedId);
  const playerCallups = callups.filter((item) => {
    if (item.expired) return false;
    if (!player) return false;
    const ids = item.selectedPlayerIds ?? item.playerIds ?? [];
    return ids.map((x) => String(x).trim()).includes(String(player.id).trim());
  });
    useEffect(() => {
    if (!player) return;
    const checkLatest = async () => {
      try {
        const fresh = await loadCallups();
        setCallups(fresh);
        const myCallups = fresh.filter((c) =>
          (c.selectedPlayerIds ?? c.playerIds ?? []).map((x) => String(x).trim()).includes(String(player.id).trim())
        );
        for (const c of myCallups) {
          if (!seenCallupIdsRef.current.has(c.id)) {
            const isFirstLoad = seenCallupIdsRef.current.size === 0;
            seenCallupIdsRef.current.add(c.id);
            if (!isFirstLoad) {
              const title = `استدعاء جديد: ${c.matchTitle || c.opponent || "مباراة"}`;
              const remText = buildCallupRemainingText(c, Date.now());
              const body = `${remText} • الملعب: ${c.location || c.venue || "ملعب الأكاديمية"}`;
              notifyPlayerCallup(title, body);
              showToast(`وصل استدعاء جديد: ${c.matchTitle || c.opponent || "مباراة"}`);
            }
          }
        }
      } catch {
        // ignore poll error
      }
    };
    checkLatest();
    const timer = setInterval(checkLatest, 10000);
    return () => clearInterval(timer);
  }, [player?.id]);

  const latestCallup = callups.find((c) => !c.expired && (player ? (c.selectedPlayerIds ?? c.playerIds ?? []).map((x) => String(x).trim()).includes(String(player.id).trim()) : false));

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? "" : prev));
    }, 2800);
  };

  const handleCardMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width - 0.5;
    const y = (e.clientY - rect.top) / rect.height - 0.5;
    setTilt({ rx: Number((-y * 10).toFixed(2)), ry: Number((x * 12).toFixed(2)) });
  };

  const handleCardMouseLeave = () => {
    setTilt({ rx: 0, ry: 0 });
  };

  const handleCallupResponse = (status: "CONFIRMED" | "APOLOGIZED") => {
    if (!player) return;
    const updated = players.map((p) =>
      p.id === player.id ? { ...p, matchCallupStatus: status } : p
    );
    setPlayers(updated);
    savePlayers(updated);
    showToast(
      status === "CONFIRMED"
        ? "تم تأكيد حضورك للمباراة بنجاح ✓"
        : "تم تسجيل اعتذارك عن المباراة."
    );
  };

  if (loading) {
    return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4">
<div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-4 animate-pulse">
          <div className="h-5 w-40 bg-slate-800 rounded-lg" />
          <div className="h-4 w-64 bg-slate-800/80 rounded-lg" />
          <div className="h-11 w-full bg-slate-800 rounded-xl" />
          <div className="h-10 w-32 bg-emerald-900/40 rounded-xl" />
        </div>
      </div>
    );
  }

  if (!unlocked || !player) {
    return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4">
<div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-black text-white">دخول اللاعب • Almadinah Academy</h1>
              <p className="text-xs text-slate-400 mt-1">أدخل كودك الخاص لعرض صورتك وتقييماتك</p>
            </div>
            <a
              href="/"
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold transition"
            >
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </a>
          </div>

          <form onSubmit={handleCodeLogin} className="space-y-3">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="مثال: SMA-1234"
              className="w-full px-4 py-3 rounded-xl bg-[#0B1120] border border-slate-700 text-white font-bold tracking-wider focus:outline-none focus:border-emerald-400"
            />
              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                />
                <span>تذكرني (عدم طلب الكود في كل مرة)</span>
              </label>
            {codeError && (
              <p className="text-xs text-red-400 font-bold">{codeError}</p>
            )}
            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm transition"
            >
              عرض ملفي وتقييماتي
            </button>
          </form>
        </div>
      </div>
    );
  }

  const skillItems = [
    { label: "التمريرات", val: player.skills?.passing ?? 80 },
    { label: "التسديد", val: player.skills?.shooting ?? 78 },
    { label: "المراوغة", val: player.skills?.dribbling ?? 82 },
    { label: "السرعة", val: player.skills?.pace ?? 81 },
    { label: "الدفاع", val: player.skills?.defense ?? 77 },
    { label: "التكتيك", val: player.skills?.tactics ?? 79 },
    { label: "الانضباط", val: player.skills?.discipline ?? 85 },
  ];

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-4 md:p-8 space-y-6">
      {/* MATCH_COUNTDOWN_BAR */}
      {player && playerCallups.length > 0 && (
        <div className="space-y-3">
          {playerCallups.slice(0, 2).map((c) => (
            <MatchCountdownBar
              key={c.id}
              callup={{
                id: c.id,
                matchTitle: c.matchTitle,
                opponent: c.opponent,
                matchDate: c.matchDate,
                matchTime: c.matchTime,
                venue: c.location || c.venue,
                expired: c.expired,
                responseStatus: c.responses?.[player.id] || "PENDING",
              }}
            />
          ))}
        </div>
      )}
<div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/90 pb-5">
        <div className="space-y-1">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
            Almadinah Academy
          </span>
          <h1 className="text-xl md:text-2xl font-black text-white tracking-tight">بطاقة اللاعب</h1>
          <p className="text-xs text-slate-400">متابعة المستوى، المهارات، الإنجازات، واستدعاء المباريات</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleLogoutCode}
            className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-bold transition cursor-pointer"
          >
            تغيير الكود ({player.accessCode || player.id})
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-sm font-bold transition"
          >
            <ArrowRight className="w-4 h-4" />
            الرئيسية
          </a>
        </div>
      </div>

      <div className="max-w-5xl mx-auto bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-slate-950 border border-slate-800/90 hover:border-emerald-500/25 rounded-2xl p-5 md:p-6 shadow-lg shadow-black/25 flex flex-wrap items-center justify-between gap-4 transition">
        <div className="flex items-center gap-4">
          {player.avatarUrl ? (
            <img
              src={player.avatarUrl}
              alt={player.name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400/70 shadow-md shadow-emerald-950/60"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-emerald-500/20 to-slate-800 border border-emerald-500/30 flex items-center justify-center text-2xl font-black text-emerald-300 shadow-md">
              {player.name.slice(0, 1)}
            </div>
          )}
          <div className="space-y-1.5">
            <h2 className="text-xl font-black text-white">{player.name}</h2>
            <p className="text-xs text-slate-300">
              السن / الفئة: <span className="font-bold text-white">{player.ageGroup}</span> • المركز:{" "}
              <span className="font-bold text-emerald-300">{player.position}</span>
            </p>
            <p className="text-xs text-slate-400">
              المدرب: <span className="font-bold text-slate-200">{player.coachName || "مدرب Almadinah Academy"}</span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-800 text-center">
            <div className="text-[11px] text-slate-400">التقييم العام</div>
            <div className="text-xl font-black text-amber-400">{player.overallRating ?? 8.0}</div>
          </div>
          <div className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-800 text-center">
            <div className="text-[11px] text-slate-400">نسبة الحضور</div>
            <div className="text-xl font-black text-emerald-400">{player.attendanceRate ?? 100}%</div>
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-emerald-400 font-bold">
            <Award className="w-5 h-5" />
            <h2>تقييمات المهارات والانضباط</h2>
          </div>
          <div className="space-y-3">
            {skillItems.map((item) => (
              <div key={item.label} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-200">{item.label}</span>
                  <span className="text-emerald-300">{item.val}/100</span>
                </div>
                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div
                    className="h-full bg-emerald-400 rounded-full"
                    style={{ width: `${Math.min(100, Math.max(0, item.val))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {player && (() => {
            const rawEnd = String(player.subscriptionEnd || "2027-01-01").trim();
            const parsedEnd = Date.parse(rawEnd);
            const subDaysLeft = Number.isNaN(parsedEnd)
              ? null
              : Math.ceil((parsedEnd - Date.now()) / 86400000);
            const isExpiredSub =
              player.subscriptionStatus === "EXPIRED" ||
              (typeof subDaysLeft === "number" && subDaysLeft <= 0);
            const isExpiringSub =
              !isExpiredSub &&
              (player.subscriptionStatus === "EXPIRING" ||
                (typeof subDaysLeft === "number" && subDaysLeft <= 7));

            if (!isExpiredSub && !isExpiringSub) return null;

            return (
    <div
                role="alert"
                aria-label="تنبيه الاشتراك الشهري"
                className={`mt-3 rounded-2xl border p-4 text-xs font-bold flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
                  isExpiredSub
                    ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
                    : "bg-amber-500/15 border-amber-500/40 text-amber-200"
                }`}
              >
<div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
      {/* أزرار تأكيد الجاهزية للاستدعاء النشط */}
      {player && latestCallup && (
        <div className="max-w-5xl mx-auto p-4 md:p-5 rounded-2xl border border-emerald-500/20 bg-gradient-to-l from-slate-900/95 via-slate-900/85 to-emerald-950/25 shadow-lg shadow-black/25 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs">
            <div className="font-bold text-white mb-0.5">
              تأكيد الجاهزية لمباراة: {latestCallup.matchTitle || latestCallup.opponent || "مباراة قادمة"}
            </div>
            <div className="text-slate-400">
              الحالة الحالية:{" "}
              <strong className={player.matchCallupStatus === "CONFIRMED" ? "text-emerald-400" : player.matchCallupStatus === "APOLOGIZED" ? "text-rose-400" : "text-amber-300"}>
                {player.matchCallupStatus === "CONFIRMED"
                  ? "جاهز ومؤكد ✓"
                  : player.matchCallupStatus === "APOLOGIZED"
                    ? "معتذر"
                    : "بانتظار التأكيد"}
              </strong>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => handleCallupResponse("CONFIRMED")}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition cursor-pointer"
            >
              تأكيد الجاهزية
            </button>
            <button
              type="button"
              onClick={() => handleCallupResponse("APOLOGIZED")}
              className="px-3.5 py-2 rounded-xl border border-rose-500/40 text-rose-300 hover:bg-rose-500/15 text-xs font-semibold transition cursor-pointer"
            >
              اعتذار
            </button>
          </div>
        </div>
      )}
                <div className="space-y-1">
                  <div className="text-sm font-extrabold">
                    {isExpiredSub
                      ? "تنبيه: اشتراكك الشهري منتهي"
                      : "تنبيه: اشتراكك الشهري قارب على الانتهاء"}
                  </div>
                  <p className="text-xs opacity-90">
                    تاريخ الانتهاء: <span className="font-extrabold">{rawEnd}</span>
                    {typeof subDaysLeft === "number" && !isExpiredSub
                      ? ` — المتبقي ${Math.max(0, subDaysLeft)} يوم`
                      : ""}
                    {" • "}
                    قيمة الاشتراك الشهري: <span className="font-extrabold">100 ريال / شهر</span>. يرجى مراجعة الإدارة للتجديد.
                  </p>
                </div>
              </div>
            );
          })()}
        </section>


</div>
      <div className="max-w-4xl mx-auto pt-2">
        <div
          onMouseMove={handleCardMouseMove}
          onMouseLeave={handleCardMouseLeave}
          style={{
            transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
            transition: "transform 160ms ease-out",
          }}
          className="bg-gradient-to-br from-slate-900 via-[#111827] to-emerald-950/30 border border-slate-800 hover:border-emerald-500/40 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4 shadow-xl"
        >
          <div className="flex items-center gap-4">
            {player.avatarUrl ? (
              <img
                src={player.avatarUrl}
                alt={player.name}
                className="w-16 h-16 rounded-2xl object-cover border border-emerald-500/40 shadow-md"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-300 font-black text-xl">
                {player.name.slice(0, 1)}
              </div>
            )}
            <div>
              <p className="text-xs text-emerald-400 font-bold">بطاقة اللاعب التفاعلية</p>
              <h2 className="text-lg font-black text-white">{player.name}</h2>
              <p className="text-xs text-slate-400">
                {player.ageGroup} • {player.position}
                {player.accessCode ? ` • كود: ${player.accessCode}` : ""}
              </p>
            </div>
          </div>
          <div className="text-left">
            <p className="text-xs text-slate-400">التقييم العام</p>
            <p className="text-2xl font-black text-amber-400">
              {player.overallRating ?? player.technicalRating ?? "—"}/10
            </p>
          </div>
        </div>
      </div>

            {/* بطاقة تفعيل إشعارات ntfy السهلة للاعب */}
      {(unlocked || player) && (
        <div className="mt-4 p-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 text-white">
          <div className="text-sm font-bold mb-1">إشعارات الاستدعاء الفورية (ntfy)</div>
          <div className="text-xs opacity-85 mb-3">
            قناة كودك: <strong dir="ltr">{resolvePlayerTopic(player, codeInput || selectedId)}</strong>
          </div>
          <div className="flex flex-wrap gap-2">
            <a
              href={`https://ntfy.sh/${encodeURIComponent(resolvePlayerTopic(player, codeInput || selectedId))}`}
              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition"
            >
              تفعيل الإشعارات في ntfy
            </a>
            <button
              type="button"
              onClick={() => {
                const topicVal = resolvePlayerTopic(player, codeInput || selectedId);
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  void navigator.clipboard.writeText(topicVal);
                  setToastMsg("تم نسخ اسم القناة");
                }
              }}
              className="px-3 py-2 rounded-xl border border-white/20 hover:bg-white/10 text-xs font-semibold transition"
            >
              نسخ اسم القناة
            </button>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl bg-emerald-600/95 text-white text-xs font-bold shadow-2xl border border-emerald-400/40 transition-all">
          {toastMsg}
        </div>
      )}
    </div>
  );
}





































