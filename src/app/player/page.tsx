"use client";

import React, { useEffect, useState } from "react";
import {
  Award,
  Bell,
  QrCode,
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
  const [selectedId, setSelectedId] = useState<string>("p1");
  const [callups, setCallups] = useState<MatchCallup[]>([]);

  useEffect(() => {
    let active = true;
    (async () => {
      const [loaded, loadedCallups] = await Promise.all([
        loadPlayers(),
        loadCallups(),
      ]);
      if (!active) return;
      setPlayers(loaded);
      if (loaded[0]) setSelectedId(loaded[0].id);
      setCallups(loadedCallups);
    })();
    return () => {
      active = false;
    };
  }, []);

  const player = players.find((p) => p.id === selectedId) || players[0];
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

  if (!player) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-8">
        جاري تحميل بيانات اللاعب...
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-4 md:p-8 space-y-8">
      <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white">بطاقة اللاعب • أكاديمية المدينة</h1>
          <p className="text-xs text-slate-400">متابعة المستوى، المهارات، الإنجازات، واستدعاء المباريات</p>
        </div>
        <a
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold transition"
        >
          <ArrowRight className="w-4 h-4" />
          الرئيسية
        </a>
      </div>

      {/* اختيار لاعب للتجربة */}
      <div className="max-w-5xl mx-auto flex flex-wrap gap-2">
        {players.map((p) => (
          <button
            key={p.id}
            type="button"
            onClick={() => setSelectedId(p.id)}
            className={`px-4 py-2 rounded-xl text-xs font-bold border transition ${
              p.id === player.id
                ? "bg-amber-500 text-slate-950 border-amber-400"
                : "bg-[#111827] text-slate-300 border-slate-800"
            }`}
          >
            {p.name} (#{p.number})
          </button>
        ))}
      </div>

      {/* تنبيه استدعاء المباراة */}
      {latestCallup && (
        <div className="max-w-5xl mx-auto bg-gradient-to-l from-[#7F1D1D] to-[#2A080C] border border-red-500/50 rounded-2xl p-5 space-y-3 shadow-xl">
          <div className="flex items-center gap-2 text-amber-300 font-black text-sm">
            <Bell className="w-5 h-5" />
            <span>إشعار استدعاء رسمي لمباراة أمام {latestCallup.opponent}</span>
          </div>
          <p className="text-sm text-white">{latestCallup.message}</p>
          <p className="text-xs text-slate-200">
            الملعب: {latestCallup.venue} • التجمع: {latestCallup.gatheringTime} • المباراة:{" "}
            {latestCallup.matchTime}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => handleCallupResponse("CONFIRMED")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-black"
            >
              <CheckCircle2 className="w-4 h-4" />
              تأكيد الحضور
            </button>
            <button
              type="button"
              onClick={() => handleCallupResponse("APOLOGIZED")}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-red-300 border border-red-500/40 text-xs font-bold"
            >
              <XCircle className="w-4 h-4" />
              اعتذار عن المباراة
            </button>
            {player.matchCallupStatus && (
              <span className="text-xs font-bold text-amber-300">
                الحالة الحالية:{" "}
                {player.matchCallupStatus === "CONFIRMED"
                  ? "مؤكد الحضور ✓"
                  : player.matchCallupStatus === "APOLOGIZED"
                  ? "معتذر"
                  : "بانتظار الرد"}
              </span>
            )}
          </div>
        </div>
      )}

      {/* بطاقة اللاعب والمهارات */}
      <div className="max-w-5xl mx-auto grid md:grid-cols-3 gap-6">
        <div className="bg-gradient-to-b from-[#2A080C] via-[#111827] to-[#0B1120] border border-amber-500/40 rounded-3xl p-6 flex flex-col justify-between space-y-6 shadow-2xl">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-4xl font-black text-amber-400">{player.overallRating}</p>
              <p className="text-xs text-slate-400 font-bold mt-1">{player.position}</p>
              <p className="text-xs text-red-300 font-bold">#{player.number}</p>
            </div>
            <img
              src="/logo.png"
              alt="S.M.A"
              className="w-14 h-14 object-contain bg-white/5 rounded-xl p-1.5"
            />
          </div>

          <div className="space-y-1">
            <h2 className="text-2xl font-black text-white">{player.name}</h2>
            <p className="text-xs text-slate-400">الفئة: {player.ageGroup}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-4 border-t border-slate-800 text-center">
            <div className="bg-[#0B1120]/80 rounded-xl p-2.5">
              <p className="text-lg font-black text-emerald-400">{player.attendanceRate}%</p>
              <p className="text-[11px] text-slate-400">نسبة الحضور</p>
            </div>
            <div className="bg-[#0B1120]/80 rounded-xl p-2.5">
              <p className="text-lg font-black text-amber-400">{player.commitmentScore}%</p>
              <p className="text-[11px] text-slate-400">الالتزام</p>
            </div>
          </div>
        </div>

        <div className="md:col-span-2 bg-[#111827] border border-slate-800 rounded-3xl p-6 space-y-6">
          <h3 className="text-lg font-extrabold text-white">توزيع المهارات والشارات</h3>

          <div className="space-y-3">
            {[
              { label: "السرعة واللياقة", val: player.skills?.pace ?? 80 },
              { label: "التمرير وبناء اللعب", val: player.skills?.passing ?? 80 },
              { label: "التسديد والإنهاء", val: player.skills?.shooting ?? 80 },
              { label: "الالتزام التكتيكي", val: player.skills?.tactics ?? 80 },
              { label: "الانضباط والروح الرياضية", val: player.skills?.discipline ?? 85 },
            ].map((s) => (
              <div key={s.label} className="space-y-1">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-300">{s.label}</span>
                  <span className="text-amber-400">{s.val}/100</span>
                </div>
                <div className="w-full h-2.5 bg-[#0B1120] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-l from-amber-400 to-[#991B1B] rounded-full"
                    style={{ width: `${s.val}%` }}
                  />
                </div>
              </div>
            ))}
          </div>

          <div className="space-y-2 pt-2">
            <p className="text-xs font-bold text-slate-400 flex items-center gap-1.5">
              <Award className="w-4 h-4 text-amber-400" />
              أوسمة وشارات الإنجاز:
            </p>
            <div className="flex flex-wrap gap-2">
              {(player.badges ?? []).map((b) => (
                <span
                  key={b}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-bold"
                >
                  🏅 {b}
                </span>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between bg-[#0B1120] border border-slate-800 rounded-2xl p-4">
            <div className="flex items-center gap-3">
              <QrCode className="w-10 h-10 text-amber-400" />
              <div>
                <p className="text-xs font-bold text-white">البطاقة الرقمية للاعب (QR)</p>
                <p className="text-[11px] text-slate-400">
                  كود اللاعب: SMA-{player.id.toUpperCase()} • اشتراك حتى {player.subscriptionEnd}
                </p>
              </div>
            </div>
            <span className="px-3 py-1 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              {player.subscriptionStatus === "ACTIVE"
                ? "ساري"
                : player.subscriptionStatus === "EXPIRING"
                ? "قارب على الانتهاء"
                : "منتهي"}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}


