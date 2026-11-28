"use client";

import React, { useEffect, useRef, useState } from "react";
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

export default function PlayerPage() {
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [selectedId, setSelectedId] = useState<string>("");
  const [callups, setCallups] = useState<MatchCallup[]>([]);
  const [codeInput, setCodeInput] = useState<string>("");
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
          icon: "/icon.svg",
          badge: "/icon.svg",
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
      if (typeof window === "undefined") return;
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return;
      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) return;

      const reg = await navigator.serviceWorker.ready;
      if (!reg || !reg.pushManager) return;

      const existingSub = await reg.pushManager.getSubscription();
      const subscription =
        existingSub ||
        (await reg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey) as unknown as BufferSource,
        }));

      await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "subscribe",
          playerId: currentPlayerId || player?.id || "",
          subscription: subscription.toJSON(),
        }),
      });
    } catch {
      // ignore push subscription error
    }
  };

  const handleEnableNotifications = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPermission(perm);
    if (perm === "granted") {
      void subscribePlayerToPush(player?.id);
      const activeC = callups.find((item) => !item.expired && (player ? (item.selectedPlayerIds ?? item.playerIds ?? []).includes(player.id) : false));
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
  };

  const handleLogoutCode = () => {
    setUnlocked(false);
    setCodeError("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("sma_player_code");
    }
  };

  const player = players.find((p) => p.id === selectedId);
    useEffect(() => {
    if (!player) return;
    const checkLatest = async () => {
      try {
        const fresh = await loadCallups();
        setCallups(fresh);
        const myCallups = fresh.filter((c) =>
          (c.selectedPlayerIds ?? c.playerIds ?? []).includes(player.id)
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

  const latestCallup = callups.find((c) => !c.expired && (player ? (c.selectedPlayerIds ?? c.playerIds ?? []).includes(player.id) : false));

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
        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-xl font-black text-white">دخول اللاعب • أكاديمية المدينة</h1>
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
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white">بطاقة اللاعب • أكاديمية المدينة</h1>
          <p className="text-xs text-slate-400">متابعة المستوى، المهارات، الإنجازات، واستدعاء المباريات</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleLogoutCode}
            className="px-3.5 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 text-xs font-bold transition"
          >
            تغيير الكود ({player.accessCode || player.id})
          </button>
          <a
            href="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold transition"
          >
            <ArrowRight className="w-4 h-4" />
            الرئيسية
          </a>
        </div>
      </div>

      <div className="max-w-5xl mx-auto bg-slate-900/80 border border-slate-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          {player.avatarUrl ? (
            <img
              src={player.avatarUrl}
              alt={player.name}
              className="w-20 h-20 rounded-2xl object-cover border-2 border-emerald-400/60"
            />
          ) : (
            <div className="w-20 h-20 rounded-2xl bg-slate-800 border border-slate-700 flex items-center justify-center text-xl font-black text-emerald-400">
              {player.name.slice(0, 1)}
            </div>
          )}
          <div className="space-y-1">
            <h2 className="text-xl font-black text-white">{player.name}</h2>
            <p className="text-xs text-slate-300">
              السن / الفئة: <span className="font-bold text-white">{player.ageGroup}</span> • المركز:{" "}
              <span className="font-bold text-emerald-300">{player.position}</span>
            </p>
            <p className="text-xs text-slate-400">
              المدرب: <span className="font-bold text-slate-200">{player.coachName || "مدرب الأكاديمية"}</span>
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
        </section>

        <section className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 text-amber-400 font-bold">
            <Bell className="w-5 h-5" />
            <h2>استدعاء المباريات والاشتراك</h2>
          </div>

          {activeAlertBanner && (
            <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-100 flex items-start justify-between gap-2">
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold text-amber-300">{activeAlertBanner.title}</div>
                <div className="text-[11px] text-amber-100/90">{activeAlertBanner.body}</div>
              </div>
              <button
                type="button"
                onClick={() => setActiveAlertBanner(null)}
                className="px-2 py-0.5 rounded-lg bg-slate-900/60 hover:bg-slate-900 text-[11px] text-slate-300 font-bold"
              >
                إغلاق
              </button>
            </div>
          )}

          {(() => {
            const myResponse =
              (latestCallup ? (latestCallup.responses?.[player.id] || "") : "") ||
              (player.matchCallupStatus && player.matchCallupStatus !== "PENDING" ? player.matchCallupStatus : "");
            const hasResponded = myResponse === "CONFIRMED" || myResponse === "APOLOGIZED";

            if (!latestCallup) {
              return <p className="text-xs text-slate-400">لا توجد استدعاءات مباريات نشطة حالياً.</p>;
            }

            if (hasResponded) {
              return (
                <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs font-bold text-emerald-200 flex items-center justify-between gap-2">
                  <span>
                    تم تسجيل ردك على استدعاء ({latestCallup.matchTitle || latestCallup.opponent || "مباراة"}):{" "}
                    {myResponse === "CONFIRMED" ? "تأكيد حضور ✓" : "اعتذار ✗"}
                  </span>
                  <span className="text-[11px] text-slate-300">تم إشعار المدرب</span>
                </div>
              );
            }

            const rawDateStr = String(latestCallup.matchDate || "").trim();
            const rawTimeStr = String(latestCallup.matchTime || latestCallup.gatheringTime || "").trim();
            const combinedCandidate = rawTimeStr ? `${rawDateStr} ${rawTimeStr}` : rawDateStr;
            const parsedTarget = Date.parse(combinedCandidate);
            const hasValidTarget = !Number.isNaN(parsedTarget);

            let countdownText = "";
            if (hasValidTarget) {
              const diffMs = parsedTarget - nowTick;
              if (diffMs > 0) {
                const totalSec = Math.floor(diffMs / 1000);
                const days = Math.floor(totalSec / 86400);
                const hours = Math.floor((totalSec % 86400) / 3600);
                const mins = Math.floor((totalSec % 3600) / 60);
                const secs = totalSec % 60;
                countdownText =
                  days > 0
                    ? `متبقي: ${days}ي ${hours}س ${mins}د ${secs}ث`
                    : `متبقي: ${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
              } else {
                countdownText = "بدأ موعد المباراة أو انتهى وقتها";
              }
            }

            const formattedDateTime = hasValidTarget
              ? new Intl.DateTimeFormat("ar-SA", {
                  dateStyle: "medium",
                  timeStyle: rawTimeStr ? "short" : undefined,
                  timeZone: "Asia/Riyadh",
                }).format(new Date(parsedTarget))
              : `${rawDateStr || "يحدد لاحقاً"}${rawTimeStr ? ` • الساعة ${rawTimeStr}` : ""}`;

            return (
              <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-3">
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div className="font-bold text-white">
                    {latestCallup.matchTitle || latestCallup.opponent || "استدعاء مباراة"}
                  </div>
                  {countdownText && (
                    <span className="px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 text-[11px] font-extrabold tabular-nums">
                      {countdownText}
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-300 space-y-1">
                  <div>الموعد: {formattedDateTime}</div>
                  <div className="text-slate-400">
                    الملعب: {latestCallup.location || latestCallup.venue || "ملعب الأكاديمية - حي الروابي"}
                  </div>
                </div>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => handleCallupResponse("CONFIRMED")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-300 text-xs font-bold transition"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    تأكيد الحضور
                  </button>
                  <button
                    type="button"
                    onClick={() => handleCallupResponse("APOLOGIZED")}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 border border-red-500/30 text-red-300 text-xs font-bold transition"
                  >
                    <XCircle className="w-4 h-4" />
                    اعتذار
                  </button>
                </div>
              </div>
            );
          })()}

                    {(() => {
            const playerHistory = callups.filter((c) =>
              player ? (c.selectedPlayerIds ?? c.playerIds ?? []).includes(player.id) : false
            );
            if (playerHistory.length === 0) return null;
            return (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="text-xs font-extrabold text-white">سجل المباريات والردود ({playerHistory.length})</div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {playerHistory.slice(0, 6).map((item) => {
                    const rStatus = (item.responses && player ? item.responses[player.id] : "") || "PENDING";
                    const statusLabel = item.expired
                      ? "منتهي"
                      : rStatus === "CONFIRMED"
                      ? "مؤكد ✓"
                      : rStatus === "APOLOGIZED"
                      ? "معتذر ✗"
                      : "بانتظار الرد";
                    const statusClass = item.expired
                      ? "bg-slate-800 text-slate-400 border-slate-700"
                      : rStatus === "CONFIRMED"
                      ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                      : rStatus === "APOLOGIZED"
                      ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
                      : "bg-amber-500/15 text-amber-300 border-amber-500/30";
                    return (
                      <div
                        key={item.id}
                        className="px-3 py-2 rounded-xl bg-[#0B1120] border border-slate-800/90 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="truncate">
                          <span className="font-bold text-white">{item.matchTitle || item.opponent || "مباراة"}</span>
                          <span className="text-slate-400"> • {item.matchDate || "موعد غير محدد"}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded-full border font-bold shrink-0 ${statusClass}`}>
                          {statusLabel}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {(() => {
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
            const badgeText = isExpiredSub
              ? "منتهي"
              : isExpiringSub
              ? "قارب على الانتهاء"
              : "ساري";
            const badgeClass = isExpiredSub
              ? "bg-rose-500/15 text-rose-300 border-rose-500/30"
              : isExpiringSub
              ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
              : "bg-emerald-500/15 text-emerald-300 border-emerald-500/30";
            return (
              <div className="pt-3 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white">حالة الاشتراك</div>
                    <p className="text-[11px] text-slate-400">
                      كود اللاعب: {player.accessCode || player.id} • اشتراك شهري (100 ريال / شهر) • ينتهي في {rawEnd}
                      {typeof subDaysLeft === "number" && subDaysLeft > 0 ? ` (${subDaysLeft} يوم متبقي)` : ""}
                    </p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold border shrink-0 ${badgeClass}`}>
                    {badgeText}
                  </span>
                </div>
                {(isExpiredSub || isExpiringSub) && (
                  <div className="p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-[11px] text-amber-200 font-bold">
                    {isExpiredSub
                      ? "تنبيه: انتهت فترة الاشتراك الشهري (100 ريال / شهر)، يرجى التواصل مع الكابتن أو الإدارة للتجديد."
                      : "تنبيه: اشتراكك الشهري (100 ريال / شهر) قارب على الانتهاء، يرجى التجهيز للتجديد قبل الموعد."}
                  </div>
                )}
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

      {toastMsg && (
        <div className="fixed bottom-5 left-5 z-50 px-4 py-3 rounded-xl bg-emerald-600/95 text-white text-xs font-bold shadow-2xl border border-emerald-400/40 transition-all">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
















