"use client";

import React, { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Star,
  Send,
  Award,
  ArrowRight,
  CheckCircle2,
} from "lucide-react";
import {
  MatchCallup,
  PlayerRecord,
  loadCallups,
  loadPlayers,
  saveCallups,
  savePlayers,
} from "@/lib/academyStore";

export default function CoachPage() {
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [callups, setCallups] = useState<MatchCallup[]>([]);
  const [mode, setMode] = useState<"TRAINING" | "MATCH">("TRAINING");
  const [scores, setScores] = useState<Record<string, number>>({});
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [selectedSquad, setSelectedSquad] = useState<string[]>([]);

  const [opponent, setOpponent] = useState("");
  const [venue, setVenue] = useState("ملعب أكاديمية المدينة - حي الروابي");
  const [gatheringTime, setGatheringTime] = useState("4:30 مساءً");
  const [matchTime, setMatchTime] = useState("5:30 مساءً");
  const [callupMessage, setCallupMessage] = useState(
    "يرجى الحضور بالزي الأساسي قبل التجمع بـ 15 دقيقة والالتزام بالتعليمات الفنية."
  );
  const [notice, setNotice] = useState("");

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
      const initScores: Record<string, number> = {};
      const initAtt: Record<string, boolean> = {};
      loaded.forEach((p) => {
        initScores[p.id] = 8;
        initAtt[p.id] = true;
      });
      setScores(initScores);
      setAttendance(initAtt);
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleSaveSession = () => {
    const updated = players.map((p) => {
      const isPresent = attendance[p.id] ?? true;
      const ratingVal = scores[p.id] ?? 8;
      const nextAttendance = isPresent
        ? Math.min(100, p.attendanceRate + 1)
        : Math.max(0, p.attendanceRate - 3);

      const nextTraining =
        mode === "TRAINING" && isPresent
          ? [...(p.trainingRatings ?? []), ratingVal]
          : (p.trainingRatings ?? []);
      const nextMatch =
        mode === "MATCH" && isPresent
          ? [...(p.matchRatings ?? []), ratingVal]
          : (p.matchRatings ?? []);

      const allVals = [...(nextTraining ?? []), ...(nextMatch ?? [])];
      const avg =
        allVals.length > 0
          ? Number((allVals.reduce((a, b) => a + b, 0) / allVals.length).toFixed(1))
          : p.overallRating;

      return {
        ...p,
        attendanceRate: nextAttendance,
        trainingRatings: nextTraining,
        matchRatings: nextMatch,
        overallRating: avg,
      };
    });

    setPlayers(updated);
    savePlayers(updated);
    setNotice(
      mode === "TRAINING"
        ? "تم حفظ حضور وتقييم التمرين (من 10) وتحديث متوسطات اللاعبين."
        : "تم حفظ حضور وتقييم المباراة (من 10) وتحديث بطاقات اللاعبين."
    );
  };

  const toggleSquadPlayer = (id: string) => {
    setSelectedSquad((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSendCallup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opponent.trim() || selectedSquad.length === 0) return;

    const newCallup: MatchCallup = {
      id: `m_${Date.now()}`,
      opponent: opponent.trim(),
      venue: venue.trim(),
      gatheringTime,
      matchTime,
      message: callupMessage.trim(),
      selectedPlayerIds: selectedSquad,
      sentAt: new Date().toLocaleString("ar-SA"),
      matchTitle: opponent.trim(),
      matchDate: matchTime.trim() || new Date().toISOString().slice(0, 10),
      location: venue.trim() || "ملعب الأكاديمية - حي الروابي",
      playerIds: [...selectedSquad],
      responses: {},
    };

    const updatedCallups = [newCallup, ...callups];
    setCallups(updatedCallups);
    saveCallups(updatedCallups);

    const updatedPlayers = players.map((p) =>
      selectedSquad.includes(p.id) ? { ...p, matchCallupStatus: "PENDING" as const } : p
    );
    setPlayers(updatedPlayers);
    savePlayers(updatedPlayers);

    setOpponent("");
    setNotice(`تم إرسال استدعاء المباراة وإشعار التنبيه إلى ${selectedSquad.length} لاعب/لاعبين.`);
  };

  const topCommitmentPlayer = [...players].sort(
    (a, b) => (b.commitmentScore ?? b.attendanceRate ?? 0) - (a.commitmentScore ?? a.attendanceRate ?? 0)
  )[0];
  const topAttendancePlayer = [...players].sort(
    (a, b) => b.attendanceRate - a.attendanceRate
  )[0];

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-4 md:p-8 space-y-8">
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-white">لوحة المدرب • أكاديمية المدينة</h1>
          <p className="text-xs text-slate-400">تحضير، تقييم تمرين ومباراة من 10، استدعاء المباريات، وتقرير الشهر</p>
        </div>
        <a
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold transition"
        >
          <ArrowRight className="w-4 h-4" />
          الرئيسية
        </a>
      </div>

      {notice && (
        <div className="max-w-6xl mx-auto bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-sm font-semibold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{notice}</span>
        </div>
      )}

      {/* تقرير نهاية الشهر */}
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-4">
        <div className="bg-gradient-to-br from-[#2A080C] to-[#111827] border border-amber-500/30 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-amber-400 font-bold">تقرير الشهر • أفضل لاعب في الالتزام</p>
            <p className="text-xl font-black text-white mt-1">
              {topCommitmentPlayer ? topCommitmentPlayer.name : "—"}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              نسبة الالتزام: {topCommitmentPlayer?.commitmentScore ?? 0}% • التقييم العام:{" "}
              {topCommitmentPlayer?.overallRating ?? 0}/10
            </p>
          </div>
          <Award className="w-10 h-10 text-amber-400" />
        </div>

        <div className="bg-gradient-to-br from-[#06281E] to-[#111827] border border-emerald-500/30 rounded-2xl p-5 flex items-center justify-between">
          <div>
            <p className="text-xs text-emerald-400 font-bold">تقرير الشهر • أفضل لاعب في الحضور</p>
            <p className="text-xl font-black text-white mt-1">
              {topAttendancePlayer ? topAttendancePlayer.name : "—"}
            </p>
            <p className="text-xs text-slate-300 mt-0.5">
              نسبة الحضور: {topAttendancePlayer?.attendanceRate ?? 0}%
            </p>
          </div>
          <ClipboardCheck className="w-10 h-10 text-emerald-400" />
        </div>
      </div>

      {/* الحضور والتقييم من 10 */}
      <section className="max-w-6xl mx-auto bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
            <Star className="w-5 h-5 text-amber-400" />
            الحضور والتقييم (من 1 إلى 10)
          </h2>

          <div className="flex items-center gap-2 bg-[#0B1120] p-1 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => setMode("TRAINING")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === "TRAINING" ? "bg-[#881337] text-white" : "text-slate-400"
              }`}
            >
              تقييم تمرين
            </button>
            <button
              type="button"
              onClick={() => setMode("MATCH")}
              className={`px-4 py-1.5 rounded-lg text-xs font-bold transition ${
                mode === "MATCH" ? "bg-amber-500 text-slate-950" : "text-slate-400"
              }`}
            >
              تقييم مباراة (منفصل)
            </button>
          </div>
        </div>

        <div className="space-y-3">
          {players.map((p) => {
            const isPresent = attendance[p.id] ?? true;
            const currentScore = scores[p.id] ?? 8;

            return (
              <div
                key={p.id}
                className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-lg bg-red-950/70 text-amber-400 font-black flex items-center justify-center text-sm">
                    #{p.number}
                  </span>
                  <div>
                    <p className="font-bold text-white">{p.name}</p>
                    <p className="text-xs text-slate-400">
                      {p.position} • المتوسط الحالي: {p.overallRating}/10
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => setAttendance({ ...attendance, [p.id]: !isPresent })}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                      isPresent
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                        : "bg-red-500/15 text-red-300 border-red-500/40"
                    }`}
                  >
                    {isPresent ? "حاضر ✓" : "غائب ✕"}
                  </button>

                  <div className="flex items-center gap-2">
                    <span className="text-xs text-slate-400">الدرجة:</span>
                    <select
                      disabled={!isPresent}
                      value={currentScore}
                      onChange={(e) =>
                        setScores({ ...scores, [p.id]: Number(e.target.value) })
                      }
                      className="px-3 py-2 rounded-xl bg-[#111827] border border-slate-700 text-sm font-bold text-amber-400 disabled:opacity-40"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                        <option key={num} value={num}>
                          {num} / 10
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <button
          type="button"
          onClick={handleSaveSession}
          className="w-full sm:w-auto px-6 py-3 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-sm transition"
        >
          حفظ التقييم والحضور
        </button>
      </section>

      {/* استدعاء المباريات وإشعار موحد */}
      <section className="max-w-6xl mx-auto bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
        <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
          <Send className="w-5 h-5 text-red-400" />
          استدعاء قائمة مباراة وإرسال إشعار موحد قوي
        </h2>

        <form onSubmit={handleSendCallup} className="space-y-4">
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <input
              type="text"
              required
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="اسم الفريق المنافس"
              className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="الملعب"
              className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={gatheringTime}
              onChange={(e) => setGatheringTime(e.target.value)}
              placeholder="وقت التجمع"
              className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
            />
            <input
              type="text"
              value={matchTime}
              onChange={(e) => setMatchTime(e.target.value)}
              placeholder="وقت المباراة"
              className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
            />
          </div>

          <textarea
            rows={2}
            value={callupMessage}
            onChange={(e) => setCallupMessage(e.target.value)}
            placeholder="الرسالة الموحدة للاعبين المختارين..."
            className="w-full px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
          />

          <div className="space-y-2">
            <p className="text-xs font-bold text-slate-300">اختر اللاعبين المستدعين للمباراة:</p>
            <div className="flex flex-wrap gap-2">
              {players.map((p) => {
                const checked = selectedSquad.includes(p.id);
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => toggleSquadPlayer(p.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                      checked
                        ? "bg-[#881337] text-white border-red-500"
                        : "bg-[#0B1120] text-slate-400 border-slate-800"
                    }`}
                  >
                    {checked ? "✓ " : ""}
                    {p.name} (#{p.number})
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="submit"
            className="px-6 py-3 rounded-xl bg-[#881337] hover:bg-[#9F1239] text-white font-black text-sm transition"
          >
            إرسال الاستدعاء والإشعار الفوري ({selectedSquad.length})
          </button>
        </form>

        {callups.length > 0 && (
          <div className="pt-4 border-t border-slate-800 space-y-2">
            <p className="text-xs font-bold text-amber-400">آخر الاستدعاءات المرسلة:</p>
            {callups.slice(0, 3).map((c) => (
              <div
                key={c.id}
                className="bg-[#0B1120] border border-slate-800 rounded-xl p-3 text-xs space-y-1"
              >
                <p className="font-bold text-white">
                  مباراة أمام {c.opponent} • التجمع: {c.gatheringTime} • المباراة: {c.matchTime}
                </p>
                <p className="text-slate-400">{c.message}</p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}




