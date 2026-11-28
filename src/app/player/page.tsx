"use client";

import React, { useEffect, useState } from "react";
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

  useEffect(() => {
    let active = true;
    (async () => {
      const [loaded, loadedCallups] = await Promise.all([
        loadPlayers(),
        loadCallups(),
      ]);
      if (!active) return;
      setPlayers(loaded);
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
      localStorage.setItem("sma_player_code", clean);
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
  const latestCallup = callups.find((c) =>
    player ? (c.selectedPlayerIds ?? c.playerIds ?? []).includes(player.id) : false
  );

  const handleCallupResponse = (status: "CONFIRMED" | "APOLOGIZED") => {
    if (!player) return;
    const updated = players.map((p) =>
      p.id === player.id ? { ...p, matchCallupStatus: status } : p
    );
    setPlayers(updated);
    savePlayers(updated);
  };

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

          {latestCallup ? (
            <div className="p-4 rounded-xl bg-[#0B1120] border border-slate-800 space-y-3">
              <div className="font-bold text-white">
                {latestCallup.matchTitle || latestCallup.opponent || "استدعاء مباراة"}
              </div>
              <div className="text-xs text-slate-400">
                الموعد: {latestCallup.matchDate || latestCallup.matchTime || "يحدد لاحقاً"} • الملعب:{" "}
                {latestCallup.location || latestCallup.venue || "ملعب الأكاديمية"}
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
          ) : (
            <p className="text-xs text-slate-400">لا توجد استدعاءات مباريات نشطة حالياً.</p>
          )}

          <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
            <div>
              <div className="text-xs font-bold text-white">حالة الاشتراك</div>
              <p className="text-[11px] text-slate-400">
                كود اللاعب: {player.accessCode || player.id} • اشتراك حتى {player.subscriptionEnd || "2027-01-01"}
              </p>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {player.subscriptionStatus === "ACTIVE"
                ? "ساري"
                : player.subscriptionStatus === "EXPIRING"
                ? "قارب على الانتهاء"
                : "منتهي"}
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
