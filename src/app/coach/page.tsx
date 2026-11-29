"use client";

import React, { useEffect, useRef, useState } from "react";
import PwaStatusBar from "../../components/PwaStatusBar";
import {
  ClipboardCheck,
  Star,
  Send,
  Award,
  ArrowRight,
  CheckCircle2,
  KeyRound,
  LogOut,
} from "lucide-react";
import {
  CoachRecord,
  MatchCallup,
  PlayerRecord,
  loadCallups,
  loadCoaches,
  loadPlayers,
  saveCallups,
  savePlayers,
} from "@/lib/academyStore";

function buildPlayerTopic(player: any, fallbackId: string): string {
  const explicit = String(player?.ntfyTopic || player?.ntfy_topic || "").trim();
  const sourceCode = explicit || String(player?.accessCode || player?.access_code || player?.code || fallbackId || "").trim();
  const cleaned = sourceCode
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
  return cleaned ? (cleaned.startsWith("sma-") ? cleaned : `sma-player-${cleaned}`) : "";
}

export default function CoachPage() {
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [coaches, setCoaches] = useState<CoachRecord[]>([]);
  const [callups, setCallups] = useState<MatchCallup[]>([]);
  const [coachCodeInput, setCoachCodeInput] = useState("");
  const [coachUnlocked, setCoachUnlocked] = useState(false);
  const [coachError, setCoachError] = useState("");
  const [rememberCoach, setRememberCoach] = useState(true);
  const [activeCoach, setActiveCoach] = useState<CoachRecord | null>(null);

  const [mode, setMode] = useState<"TRAINING" | "MATCH">("TRAINING");
  const [scores, setScores] = useState<Record<string, number>>({});
  const [attendance, setAttendance] = useState<Record<string, boolean>>({});
  const [selectedSquad, setSelectedSquad] = useState<string[]>([]);

  const [opponent, setOpponent] = useState("");
  const [venue, setVenue] = useState("ملعب Almadinah Academy - حي الروابي");
  const [gatheringTime, setGatheringTime] = useState("4:30 مساءً");
  const [matchTime, setMatchTime] = useState("5:30 مساءً");
  const [callupMessage, setCallupMessage] = useState(
    "يرجى الحضور بالزي الأساسي قبل التجمع بـ 15 دقيقة والالتزام بالتعليمات الفنية."
  );
  const [notice, setNotice] = useState("");

  useEffect(() => {
    let active = true;
    (async () => {
      const [loaded, loadedCallups, loadedCoaches] = await Promise.all([
        loadPlayers(),
        loadCallups(),
        loadCoaches(),
      ]);
      if (!active) return;
      setPlayers(loaded);
      setCallups(loadedCallups);
      setCoaches(loadedCoaches);

      const initScores: Record<string, number> = {};
      const initAtt: Record<string, boolean> = {};
      loaded.forEach((p) => {
        initScores[p.id] = p.overallRating || 0;
        initAtt[p.id] = true;
      });
      setScores(initScores);
      setAttendance(initAtt);

      const savedCode =
        typeof window !== "undefined"
          ? (localStorage.getItem("sma_coach_code") || "").trim().toUpperCase()
          : "";
      if (savedCode) {
        setCoachCodeInput(savedCode);
        const found = loadedCoaches.find(
          (c) => (c.accessCode || "").trim().toUpperCase() === savedCode
        );
        if (found) {
          setActiveCoach(found);
          setCoachUnlocked(true);
        }
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const handleCoachLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = coachCodeInput.trim().toUpperCase();
    if (!clean) {
      setCoachError("من فضلك أدخل كود المدرب.");
      return;
    }
    const found = coaches.find(
      (c) => (c.accessCode || "").trim().toUpperCase() === clean
    );
    if (!found) {
      setCoachError("كود المدرب غير صحيح أو غير مسجل في الإدارة.");
      return;
    }
    setCoachError("");
    setActiveCoach(found);
    setCoachUnlocked(true);
    if (typeof window !== "undefined") {
      if (rememberCoach) {
        localStorage.setItem("sma_coach_code", clean);
      } else {
        localStorage.removeItem("sma_coach_code");
      }
    }
  };

  const handleCoachLogout = () => {
    setCoachUnlocked(false);
    setActiveCoach(null);
    setCoachError("");
    if (typeof window !== "undefined") {
      localStorage.removeItem("sma_coach_code");
    }
  };

  const handleSaveSession = () => {
    const updated = players.map((p) => {
      const isPresent = attendance[p.id] ?? true;
      const ratingVal = scores[p.id] ?? 0;
      const prevAttendance = Number(p.attendanceRate ?? 0);
      const nextAttendance = isPresent
        ? Math.min(100, prevAttendance === 0 ? 100 : Math.round((prevAttendance + 100) / 2))
        : Math.max(0, prevAttendance === 0 ? 0 : prevAttendance - 5);

      return {
        ...p,
        attendanceRate: nextAttendance,
        commitmentScore: nextAttendance,
        overallRating: ratingVal,
        technicalRating: ratingVal,
        coachName: activeCoach?.name || p.coachName || "",
        updatedAt: new Date().toISOString(),
      };
    });
    setPlayers(updated);
    savePlayers(updated);
    // renewal ready
    setNotice("تم حفظ التقييمات والحضور بنجاح ✓");
    setTimeout(() => setNotice(""), 3000);
  };

    const triggerStrongCallupAlert = (title: string, body: string) => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(880, ctx.currentTime);
        gain.gain.setValueAtTime(0.15, ctx.currentTime);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.25);
      }
    } catch {
      // ignore audio error
    }

    if (typeof window !== "undefined" && "Notification" in window) {
      const showNotif = () => {
        try {
          new Notification(title, {
            body,
            icon: "/icon.svg",
            badge: "/icon.svg",
            tag: "sma-callup-alert",
          });
        } catch {
          // ignore notification error
        }
      };
      if (Notification.permission === "granted") {
        showNotif();
      } else if (Notification.permission === "default") {
        Notification.requestPermission().then((perm) => {
          if (perm === "granted") showNotif();
        }).catch(() => {});
      }
    }
  };

    const [sentCallups, setSentCallups] = useState<MatchCallup[]>([]);
  const [callupTab, setCallupTab] = useState<"active" | "archive">("active");
  const prevResponsesRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (!coachUnlocked) return;
    let mounted = true;
    const pollCallups = async () => {
      try {
        const list = await loadCallups();
        if (!mounted) return;
        setSentCallups(list);

        const nextMap: Record<string, string> = {};
        for (const c of list) {
          const resps = c.responses || {};
          for (const [pid, status] of Object.entries(resps)) {
            const key = `${c.id}:${pid}`;
            nextMap[key] = String(status);
            const prevStatus = prevResponsesRef.current[key];
            if (prevStatus && prevStatus !== String(status)) {
              const pObj = players.find((pl) => pl.id === pid);
              const pName = pObj?.name || "لاعب";
              const label = status === "CONFIRMED" ? "أكد الحضور ✓" : "اعتذر عن الحضور ✗";
              const msg = `رد اللاعب ${pName}: ${label} (${c.matchTitle || c.opponent || "مباراة"})`;
              setNotice(msg);
              triggerStrongCallupAlert("تحديث رد لاعب على الاستدعاء", msg);
            }
          }
        }
        prevResponsesRef.current = nextMap;
      } catch {
        // ignore
      }
    };
    pollCallups();
    const id = setInterval(pollCallups, 10000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, [coachUnlocked, players]);

              const handleCopyCallupWhatsApp = async (targetCallup: MatchCallup) => {
    try {
      const title = String(targetCallup.matchTitle || targetCallup.opponent || "استدعاء مباراة").trim();
      const dateStr = String(targetCallup.matchDate || targetCallup.matchTime || "").trim();
      const venueStr = String(targetCallup.location || targetCallup.venue || "ملعب الأكاديمية").trim();
      const origin = typeof window !== "undefined" && window.location?.origin ? window.location.origin : "https://almadinah-academy.vercel.app";
      const playerPortalUrl = `${origin}/player`;

      const lines = [
        `⚽ *استدعاء مباراة — Almadinah Academy*`,
        `🏆 *اللقاء:* ${title}`,
        dateStr ? `📅 *الموعد:* ${dateStr}` : "",
        `📍 *الملعب:* ${venueStr}`,
        `يرجى تأكيد الحضور أو الاعتذار عبر بوابة اللاعب:`,
        playerPortalUrl,
      ].filter(Boolean);

      const text = lines.join("\n");
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setNotice(`تم نسخ رسالة واتساب الخاصة بـ "${title}" ✓`);
    } catch {
      setNotice("تعذر نسخ رسالة واتساب تلقائياً.");
    }
    setTimeout(() => setNotice(""), 3000);
  };

  const handleRemindPendingPush = async (targetCallup: MatchCallup) => {
    try {
      const pids = Array.from(new Set(targetCallup.selectedPlayerIds ?? targetCallup.playerIds ?? []));
      const resps = targetCallup.responses || {};
      const pendingIds = pids.filter((pid) => {
        const st = resps[pid];
        return st !== "CONFIRMED" && st !== "APOLOGIZED";
      });

      if (pendingIds.length === 0) {
        setNotice("جميع اللاعبين في هذا الاستدعاء قاموا بالرد بالفعل ✓");
        setTimeout(() => setNotice(""), 3000);
        return;
      }

      const matchLabel = targetCallup.matchTitle || targetCallup.opponent || "استدعاء مباراة";
      const originBase = typeof window !== "undefined" ? window.location.origin : "https://almadinah-academy.vercel.app";
      await Promise.allSettled(
        pendingIds.map(async (pid) => {
          const cleanPid = String(pid).trim();
          const pMatch = players.find((pl) => String(pl.id).trim() === cleanPid) as any;
          const pName = pMatch?.name ? String(pMatch.name).trim() : `لاعب (${cleanPid})`;
          const rawTopicSrc = String(
            pMatch?.ntfyTopic || pMatch?.ntfy_topic || pMatch?.accessCode || pMatch?.access_code || pMatch?.code || cleanPid
          ).trim();
          const cleanedTopic = rawTopicSrc
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
          const targetTopic = cleanedTopic ? (cleanedTopic.startsWith("sma-") ? cleanedTopic : `sma-player-${cleanedTopic}`) : "";
          const codeParam = encodeURIComponent(String(pMatch?.accessCode || pMatch?.access_code || pMatch?.code || cleanPid).trim());
          const reminderUrl = codeParam ? `${originBase}/player?code=${codeParam}` : `${originBase}/player`;
          const reminderMsg = `تذكير يا كابتن ${pName} بخصوص استدعاء (${matchLabel}) — برجاء تأكيد جاهزيتك أو الاعتذار من بطاقتك.`;

          await fetch("/api/ntfy", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(targetTopic ? { topic: targetTopic } : {}),
              title: "Almadinah Academy Reminder",
              message: reminderMsg,
              url: reminderUrl,
              actionLabel: "تأكيد الجاهزية",
              priority: "high",
            }),
          });
        })
      );
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          targetPlayerIds: pendingIds,
          title: `تذكير استدعاء: ${matchLabel}`,
          body: `بانتظار ردك على استدعاء (${matchLabel}) — يرجى تأكيد الحضور أو الاعتذار.`,
          url: "/player",
        }),
      });
      let data = await res.json().catch(() => null);
      if (res.ok && data?.ok && Number(data?.sent ?? 0) === 0 && pendingIds.length > 0) {
        const fallbackRes = await fetch("/api/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send",
            title: `تذكير استدعاء: ${matchLabel}`,
            body: `بانتظار ردك على استدعاء (${matchLabel}) — يرجى تأكيد الحضور أو الاعتذار.`,
            url: "/player",
          }),
        });
        data = await fallbackRes.json().catch(() => data);
      }
      const firstErr = Array.isArray(data?.errors) && data.errors.length > 0
        ? ` | خطأ: ${data.errors[0].statusCode || ""} ${data.errors[0].message || ""}`.trim()
        : "";
      if (res.ok && data?.ok) {
        setNotice(`تذكير Push: تم إرسال ${data.sent ?? 0} من ${data.total ?? pendingIds.length}${firstErr}`);
      } else {
        setNotice(data?.error || `تعذر إرسال تذكير Push${firstErr}`);
      }
    } catch {
      setNotice("حدث خطأ أثناء إرسال تذكير Push.");
    }
    setTimeout(() => setNotice(""), 3500);
  };

  const handleTestPushNotification = async () => {
    try {
      const res = await fetch("/api/push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "send",
          title: "اختبار إشعار - Almadinah Academy",
          body: "إشعار تجريبي للتأكد من عمل Web Push + VAPID بنجاح.",
          url: "/player",
        }),
      });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setNotice(`تم إرسال إشعار Push التجريبي (${data.sent ?? 0} مشترك) ✓`);
      } else {
        setNotice(data?.error || "تعذر إرسال الإشعار التجريبي — تأكد من إعداد مفاتيح VAPID.");
      }
    } catch {
      setNotice("حدث خطأ أثناء الاتصال بخدمة الإشعارات.");
    }
    setTimeout(() => setNotice(""), 3500);
  };

  const handleExportCallupsCsv = () => {
    const rows: string[][] = [
      ["المباراة / المنافس", "التاريخ", "الملعب", "الحالة", "اسم اللاعب", "حالة الرد"],
    ];
    for (const c of sentCallups) {
      const pids = Array.from(new Set(c.selectedPlayerIds ?? c.playerIds ?? []));
      const resps = c.responses || {};
      const title = String(c.matchTitle || c.opponent || "استدعاء مباراة");
      const dateStr = String(c.matchDate || c.matchTime || "");
      const venueStr = String(c.location || c.venue || "ملعب الأكاديمية");
      const statusStr = c.expired ? "منتهي" : "نشط";
      if (pids.length === 0) {
        rows.push([title, dateStr, venueStr, statusStr, "-", "-"]);
      } else {
        for (const pid of pids) {
          const foundPlayer = players.find((p) => p.id === pid);
          const pName = foundPlayer ? foundPlayer.name : pid;
          const rCode = resps[pid] || "PENDING";
          const rLabel =
            rCode === "CONFIRMED"
              ? "مؤكد"
              : rCode === "APOLOGIZED"
              ? "معتذر"
              : "بانتظار الرد";
          rows.push([title, dateStr, venueStr, statusStr, pName, rLabel]);
        }
      }
    }
    const csvBody = rows
      .map((r) => r.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob(["\uFEFF" + csvBody], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `sma-callups-roster-${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    setNotice("تم تصدير كشف الاستدعاءات والردود بصيغة CSV ✓");
    setTimeout(() => setNotice(""), 3000);
  };

  const handleRenewPlayerSubscription = async (targetPlayer: PlayerRecord) => {
    const baseMs = Date.parse(String(targetPlayer.subscriptionEnd || ""));
    const startMs = Number.isNaN(baseMs) || baseMs < Date.now() ? Date.now() : baseMs;
    const nextEndDate = new Date(startMs + 30 * 86400000).toISOString().slice(0, 10);
    const updatedList = players.map((p) =>
      p.id === targetPlayer.id
        ? { ...p, subscriptionStatus: "ACTIVE" as const, subscriptionEnd: nextEndDate }
        : p
    );
    setPlayers(updatedList);
    await savePlayers(updatedList);
    setNotice(`تم تجديد الاشتراك الشهري (100 ريال / شهر) للاعب "${targetPlayer.name}" حتى ${nextEndDate} ✓`);
    setTimeout(() => setNotice(""), 3500);
  };

  const handleMarkCallupExpired = async (callup: MatchCallup) => {
    const updated: MatchCallup = { ...callup, expired: true };
    setSentCallups((prev) => prev.map((item) => (item.id === callup.id ? updated : item)));
    await saveCallups([updated, ...sentCallups.filter((item) => item.id !== updated.id)]);

    try {
      const pids = Array.from(new Set(callup.selectedPlayerIds ?? callup.playerIds ?? []));
      const matchLabel = callup.matchTitle || callup.opponent || "مباراة";
      const originBase = typeof window !== "undefined" ? window.location.origin : "https://almadinah-academy.vercel.app";
      await Promise.allSettled(
        pids.map(async (pid) => {
          const cleanPid = String(pid).trim();
          const pMatch = players.find((pl) => String(pl.id).trim() === cleanPid) as any;
          const rawTopicSrc = String(
            pMatch?.ntfyTopic || pMatch?.ntfy_topic || pMatch?.accessCode || pMatch?.access_code || pMatch?.code || cleanPid
          ).trim();
          const cleanedTopic = rawTopicSrc
            .toLowerCase()
            .replace(/[^a-z0-9_-]/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "");
          const targetTopic = cleanedTopic ? (cleanedTopic.startsWith("sma-") ? cleanedTopic : `sma-player-${cleanedTopic}`) : "";
          const codeParam = encodeURIComponent(String(pMatch?.accessCode || pMatch?.access_code || pMatch?.code || cleanPid).trim());
          const playerUrl = codeParam ? `${originBase}/player?code=${codeParam}` : `${originBase}/player`;

          await fetch("/api/ntfy", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...(targetTopic ? { topic: targetTopic } : {}),
              title: "Almadinah Academy Callup Closed",
              message: `تم إنهاء/إغلاق استدعاء (${matchLabel}) بواسطة الجهاز الفني.`,
              url: playerUrl,
              actionLabel: "فتح بطاقة اللاعب",
              priority: "default",
            }),
          });
        })
      );
    } catch {
      // ignore ntfy network error
    }

    setNotice(`تم إنهاء استدعاء "${callup.matchTitle || callup.opponent || "مباراة"}" وإخفاؤه من عند اللاعبين.`);
  };

  const handleCreateCallup = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opponent.trim() || selectedSquad.length === 0) {
      setNotice("اختر المنافس ولاعباً واحداً على الأقل لإرسال الاستدعاء.");
      return;
    }
    const newCallup: MatchCallup = {
      id: `callup_${Date.now()}`,
      matchTitle: `مباراة ${opponent.trim()}`,
      opponent: opponent.trim(),
      matchDate: new Date().toISOString().slice(0, 10),
      matchTime,
      gatheringTime,
      location: venue,
      venue,
      notes: callupMessage,
      message: callupMessage,
      playerIds: selectedSquad,
      selectedPlayerIds: selectedSquad,
      responses: {},
    };
    const nextCallups = [newCallup, ...callups];
    setCallups(nextCallups);
    saveCallups(nextCallups);
    void (async () => {
      try {
        const pushRes = await fetch("/api/push", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "send",
            targetPlayerIds: selectedSquad,
            title: `استدعاء مباراة: ${opponent.trim()}`,
            body: `تم إرسال استدعاء مباراة ضد ${opponent.trim()}${newCallup.matchDate || newCallup.matchTime ? ` (${newCallup.matchDate || newCallup.matchTime})` : ""} — يرجى تأكيد الحضور أو الاعتذار.`,
            url: "/player",
          }),
        });
        let pushData = await pushRes.json().catch(() => null);
        if (pushRes.ok && pushData?.ok && Number(pushData?.sent ?? 0) === 0 && selectedSquad.length > 0) {
          const fallbackPush = await fetch("/api/push", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              action: "send",
              title: `استدعاء مباراة: ${opponent.trim()}`,
              body: `تم إرسال استدعاء مباراة ضد ${opponent.trim()}${newCallup.matchDate || newCallup.matchTime ? ` (${newCallup.matchDate || newCallup.matchTime})` : ""} — يرجى تأكيد الحضور أو الاعتذار.`,
              url: "/player",
            }),
          });
          pushData = await fallbackPush.json().catch(() => pushData);
        }
        const firstPushErr = Array.isArray(pushData?.errors) && pushData.errors.length > 0
          ? ` | خطأ: ${pushData.errors[0].statusCode || ""} ${pushData.errors[0].message || ""}`.trim()
          : "";
      try {
        const originUrl = typeof window !== "undefined" ? window.location.origin : "https://almadinah-academy.vercel.app";
        const playerLink = `${originUrl}/player`;
        const venueText = newCallup.location || newCallup.venue || "ملعب الأكاديمية";
        const timeText = [newCallup.matchDate, newCallup.matchTime].filter(Boolean).join(" - ");
        const uniqueSquadIds = Array.from(new Set(selectedSquad.map((id) => String(id).trim()).filter(Boolean)));

        await Promise.allSettled(
          uniqueSquadIds.map(async (pid) => {
            const matchedPlayer = players.find((p) => String(p.id).trim() === pid) as
              | (typeof players)[number] & { ntfyTopic?: string; ntfy_topic?: string }
              | undefined;
            const playerName = matchedPlayer?.name ? matchedPlayer.name.trim() : `لاعب (${pid})`;
            const customTopic = buildPlayerTopic(matchedPlayer, pid);

            const playerMsg = [
              `يا كابتن ${playerName}، تم استدعاؤك لمباراة: ${newCallup.matchTitle || opponent.trim()}`,
              timeText ? `الموعد: ${timeText}` : "",
              newCallup.gatheringTime ? `وقت التجمع: ${newCallup.gatheringTime}` : "",
              `الملعب: ${venueText}`,
              newCallup.notes ? `ملاحظات: ${newCallup.notes}` : "",
            ]
              .filter(Boolean)
              .join("\n");

            const playerCodeParam = encodeURIComponent(String((matchedPlayer as any)?.accessCode || (matchedPlayer as any)?.access_code || (matchedPlayer as any)?.code || pid || "").trim());
            const perPlayerLink = playerCodeParam ? `${playerLink}?code=${playerCodeParam}` : playerLink;
            await fetch("/api/ntfy", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                ...(customTopic ? { topic: customTopic } : {}),
                title: "Almadinah Academy Callup",
                message: playerMsg,
                url: perPlayerLink,
                priority: "urgent",
              }),
            });
          })
        );
      } catch {
        // ignore ntfy network error
      }
        if (pushRes.ok && pushData?.ok) {
          setNotice(`تم إرسال الاستدعاء وإشعار Push (${pushData.sent ?? 0}/${pushData.total ?? 0} جهاز)${firstPushErr}`);
        } else if (pushData?.error) {
          setNotice(`تم حفظ الاستدعاء — تنبيه Push: ${pushData.error}${firstPushErr}`);
        }
      } catch {
        // ignore network push error
      }
    })();
    setOpponent("");
    setSelectedSquad([]);
    setNotice("تم إرسال استدعاء المباراة للاعبين المختارين ✓");
    triggerStrongCallupAlert("استدعاء جديد من Almadinah Academy", "تم إرسال استدعاء مباراة ضد  في  الساعة ");
    setTimeout(() => setNotice(""), 3000);
  };

  if (!coachUnlocked) {
    return (
      <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 flex items-center justify-center p-4">
      <div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
        <div className="w-full max-w-md bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5 shadow-2xl">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-emerald-400" />
              <h1 className="text-lg font-black text-white">دخول بوابة المدرب</h1>
            </div>
            <a href="/" className="text-xs text-slate-400 hover:text-white inline-flex items-center gap-1">
              <ArrowRight className="w-3.5 h-3.5" />
              الرئيسية
            </a>
          </div>

          <p className="text-xs text-slate-400 leading-relaxed">
            أدخل كود المدرب الصادر من الإدارة لفتح تقييم اللاعبين، الحضور، واستدعاء المباريات.
          </p>

          <form onSubmit={handleCoachLogin} className="space-y-4">
            <input
              type="text"
              value={coachCodeInput}
              onChange={(e) => setCoachCodeInput(e.target.value)}
              placeholder="مثال: COACH-1234"
              className="w-full px-4 py-3 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white font-mono uppercase focus:outline-none focus:border-emerald-400"
            />

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={rememberCoach}
                onChange={(e) => setRememberCoach(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
              />
              <span>تذكرني (عدم طلب الكود في كل مرة)</span>
            </label>

            {coachError && (
              <p className="text-xs text-red-400 font-bold">{coachError}</p>
            )}

            <button
              type="submit"
              className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition"
            >
              دخول بوابة المدرب
            </button>
          </form>
        <div className="lg:col-span-3 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">متابعة ردود اللاعبين على الاستدعاءات</h2>
            <div className="inline-flex rounded-xl bg-[#0B1120] border border-slate-800 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCallupTab("active")}
                className={`px-3 py-1 rounded-lg transition ${
                  callupTab === "active" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
                }`}
              >
                النشطة ({sentCallups.filter((item) => !item.expired).length})
              </button>
              <button
                type="button"
                onClick={() => setCallupTab("archive")}
                className={`px-3 py-1 rounded-lg transition ${
                  callupTab === "archive" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                الأرشيف ({sentCallups.filter((item) => Boolean(item.expired)).length})
              </button>
            </div>
          </div>
          {sentCallups.length === 0 ? (
            <p className="text-xs text-slate-400">لا توجد استدعاءات مرسلة بعد.</p>
          ) : (
            
          <div className="space-y-3">
              <div className="grid md:grid-cols-2 gap-4">
              {[...sentCallups].filter((item) => callupTab === "archive" ? Boolean(item.expired) : !item.expired).slice(0, 6).map((c) => {
                const pids = Array.from(new Set(c.selectedPlayerIds ?? c.playerIds ?? []));
                const resps = c.responses || {};
                const confirmedCount = pids.filter((id) => resps[id] === "CONFIRMED").length;
                const apologizedCount = pids.filter((id) => resps[id] === "APOLOGIZED").length;
                const pendingCount = Math.max(0, pids.length - confirmedCount - apologizedCount);
                const readinessPct = pids.length > 0 ? Math.round((confirmedCount / pids.length) * 100) : 0;
                return (
                  <div key={c.id} className="scifi-panel hover:border-emerald-400/40 rounded-2xl p-4 space-y-3 transition">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        مؤكد: {confirmedCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        معتذر: {apologizedCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        منتظر: {pendingCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700/80">
                        الإجمالي: {pids.length}
                      </span>
                      <span className="scifi-badge px-2.5 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-400/35">
                        جاهزية: {readinessPct}%
                      </span>
                    </div>
      <div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
                  {!c.expired && (
                    <button
                      type="button"
                      onClick={() => void handleRemindPendingPush(c)}
                      className="mt-3 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-extrabold transition"
                    >
                      تذكير المنتظرين Push
                    </button>
                  )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black text-white">{c.matchTitle || c.opponent || "استدعاء مباراة"}</p>
                      <span className="text-xs text-amber-400">{c.matchDate || c.matchTime || ""}</span>
                    {!c.expired ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkCallupExpired(c)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-bold transition"
                      >
                        انتهى موعد المباراة
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-bold">
                        منتهي
                      </span>
                    )}
                    </div>
                    <p className="text-xs text-slate-400">{c.location || c.venue || "ملعب الأكاديمية"}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {pids.map((pid) => {
                        const pl = players.find((item) => item.id === pid);
                        const st = resps[pid] || "PENDING";
                        const badgeClass =
                          st === "CONFIRMED"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : st === "APOLOGIZED"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-slate-800 text-slate-300 border-slate-700";
                        const statusText =
                          st === "CONFIRMED" ? "سيحضر ✓" : st === "APOLOGIZED" ? "معتذر ✗" : "بانتظار الرد";
                        return (
                          <span key={pid} className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${badgeClass}`}>
                            {pl?.name || pid}: {statusText}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          )}
        </div>
        </div>
      </div>
    );
  }

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-4 md:p-8 space-y-6">
      <div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 bg-[#111827] border border-slate-800 rounded-2xl p-4">
        <div>
          <h1 className="text-xl font-black text-white">بوابة المدرب — {activeCoach?.name}</h1>
          <p className="text-xs text-slate-400">
            التخصص: {activeCoach?.specialty} • كود: <span className="font-mono text-emerald-400">{activeCoach?.accessCode}</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <a href="/admin" className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold">
            لوحة الإدارة
          </a>
          <button
            type="button"
            onClick={handleCoachLogout}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 text-xs font-bold"
          >
            <LogOut className="w-3.5 h-3.5" />
            خروج
          </button>
        </div>
      </div>

      {notice && (
        <div className="max-w-6xl mx-auto px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4" />
          {notice}
        </div>
      )}

      <div className="max-w-6xl mx-auto grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <h2 className="text-base font-extrabold text-white flex items-center gap-2">
              <ClipboardCheck className="w-5 h-5 text-emerald-400" />
              تقييم وحضور اللاعبين
            </h2>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setMode("TRAINING")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === "TRAINING" ? "bg-emerald-600 text-white" : "bg-slate-800 text-slate-300"}`}
              >
                تدريب
              </button>
              <button
                type="button"
                onClick={() => setMode("MATCH")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold ${mode === "MATCH" ? "bg-amber-500 text-slate-950" : "bg-slate-800 text-slate-300"}`}
              >
                مباراة
              </button>
            </div>
          </div>

          <div className="space-y-3">
            {players.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center justify-between gap-3 bg-[#0B1120] border border-slate-800 rounded-xl p-3.5">
                <div>
                  <p className="text-sm font-bold text-white">{p.name}</p>
                  <p className="text-xs text-slate-400">{p.ageGroup} • {p.position} • الحضور: {p.attendanceRate ?? 0}%</p>
                </div>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs text-slate-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={attendance[p.id] ?? true}
                      onChange={(e) => setAttendance((prev) => ({ ...prev, [p.id]: e.target.checked }))}
                      className="rounded border-slate-600 text-emerald-500"
                    />
                    <span>حاضر</span>
                  </label>
                  <div className="flex items-center gap-1">
                    <Star className="w-4 h-4 text-amber-400" />
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.5}
                      value={scores[p.id] ?? 0}
                      onChange={(e) => setScores((prev) => ({ ...prev, [p.id]: Number(e.target.value) }))}
                      className="w-16 px-2 py-1 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white text-center"
                    />
                  </div>
                </div>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={handleSaveSession}
            className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-extrabold transition"
          >
            حفظ التقييم والحضور
          </button>
        </div>

        <div className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
          <h2 className="text-base font-extrabold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" />
            استدعاء مباراة
          </h2>

          <form onSubmit={handleCreateCallup} className="space-y-3">
            <input
              type="text"
              value={opponent}
              onChange={(e) => setOpponent(e.target.value)}
              placeholder="اسم الفريق المنافس *"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-xs text-white"
            />
            <input
              type="text"
              value={venue}
              onChange={(e) => setVenue(e.target.value)}
              placeholder="الملعب"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-xs text-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={gatheringTime}
                onChange={(e) => setGatheringTime(e.target.value)}
                placeholder="وقت التجمع"
                className="w-full px-3 py-2 rounded-xl bg-[#0B1120] border border-slate-700 text-xs text-white"
              />
              <input
                type="text"
                value={matchTime}
                onChange={(e) => setMatchTime(e.target.value)}
                placeholder="وقت المباراة"
                className="w-full px-3 py-2 rounded-xl bg-[#0B1120] border border-slate-700 text-xs text-white"
              />
            </div>
            <textarea
              rows={2}
              value={callupMessage}
              onChange={(e) => setCallupMessage(e.target.value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0B1120] border border-slate-700 text-xs text-white"
            />

            <div className="max-h-40 overflow-y-auto space-y-1.5 bg-[#0B1120] border border-slate-800 rounded-xl p-2.5">
              {players.map((p) => {
                const checked = selectedSquad.includes(p.id);
                return (
                  <label key={p.id} className="flex items-center justify-between text-xs text-slate-300 cursor-pointer py-1">
                    <span>{p.name}</span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() =>
                        setSelectedSquad((prev) =>
                          checked ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                        )
                      }
                      className="rounded border-slate-600 text-amber-500"
                    />
                  </label>
                );
              })}
            </div>

            <button
              type="submit"
              className="w-full py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 transition"
            >
              <Send className="w-3.5 h-3.5" />
              إرسال الاستدعاء
            </button>
          </form>
        </div>
        <div className="lg:col-span-3 bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-extrabold text-white">متابعة ردود اللاعبين على الاستدعاءات</h2>
            <div className="inline-flex rounded-xl bg-[#0B1120] border border-slate-800 p-1 text-xs font-bold">
              <button
                type="button"
                onClick={() => setCallupTab("active")}
                className={`px-3 py-1 rounded-lg transition ${
                  callupTab === "active" ? "bg-amber-500 text-slate-950" : "text-slate-300 hover:text-white"
                }`}
              >
                النشطة ({sentCallups.filter((item) => !item.expired).length})
              </button>
              <button
                type="button"
                onClick={() => setCallupTab("archive")}
                className={`px-3 py-1 rounded-lg transition ${
                  callupTab === "archive" ? "bg-slate-700 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                الأرشيف ({sentCallups.filter((item) => Boolean(item.expired)).length})
              </button>
            </div>
          </div>
          {sentCallups.length === 0 ? (
            <p className="text-xs text-slate-400">لا توجد استدعاءات مرسلة بعد.</p>
          ) : (
            
          <div className="space-y-3">
              <div className="grid md:grid-cols-2 gap-4">
              {[...sentCallups].filter((item) => callupTab === "archive" ? Boolean(item.expired) : !item.expired).slice(0, 6).map((c) => {
                const pids = Array.from(new Set(c.selectedPlayerIds ?? c.playerIds ?? []));
                const resps = c.responses || {};
                const confirmedCount = pids.filter((id) => resps[id] === "CONFIRMED").length;
                const apologizedCount = pids.filter((id) => resps[id] === "APOLOGIZED").length;
                const pendingCount = Math.max(0, pids.length - confirmedCount - apologizedCount);
                const readinessPct = pids.length > 0 ? Math.round((confirmedCount / pids.length) * 100) : 0;
                return (
                  <div key={c.id} className="scifi-panel hover:border-emerald-400/40 rounded-2xl p-4 space-y-3 transition">
                    <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                      <span className="px-2 py-0.5 rounded-lg bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                        مؤكد: {confirmedCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-rose-500/15 text-rose-300 border border-rose-500/30">
                        معتذر: {apologizedCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-300 border border-amber-500/30">
                        منتظر: {pendingCount}
                      </span>
                      <span className="px-2 py-0.5 rounded-lg bg-slate-800 text-slate-300 border border-slate-700/80">
                        الإجمالي: {pids.length}
                      </span>
                      <span className="scifi-badge px-2.5 py-0.5 rounded-lg bg-emerald-500/10 text-emerald-300 border border-emerald-400/35">
                        جاهزية: {readinessPct}%
                      </span>
                    </div>
      <div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
                  {!c.expired && (
                    <button
                      type="button"
                      onClick={() => void handleRemindPendingPush(c)}
                      className="mt-3 px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-extrabold transition"
                    >
                      تذكير المنتظرين Push
                    </button>
                  )}
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-black text-white">{c.matchTitle || c.opponent || "استدعاء مباراة"}</p>
                      <span className="text-xs text-amber-400">{c.matchDate || c.matchTime || ""}</span>
                    {!c.expired ? (
                      <button
                        type="button"
                        onClick={() => void handleMarkCallupExpired(c)}
                        className="px-2.5 py-1 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-[11px] font-bold transition"
                      >
                        انتهى موعد المباراة
                      </button>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-400 text-[11px] font-bold">
                        منتهي
                      </span>
                    )}
                    </div>
                    <p className="text-xs text-slate-400">{c.location || c.venue || "ملعب الأكاديمية"}</p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {pids.map((pid) => {
                        const pl = players.find((item) => item.id === pid);
                        const st = resps[pid] || "PENDING";
                        const badgeClass =
                          st === "CONFIRMED"
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/40"
                            : st === "APOLOGIZED"
                            ? "bg-rose-500/15 text-rose-300 border-rose-500/40"
                            : "bg-slate-800 text-slate-300 border-slate-700";
                        const statusText =
                          st === "CONFIRMED" ? "سيحضر ✓" : st === "APOLOGIZED" ? "معتذر ✗" : "بانتظار الرد";
                        return (
                          <span key={pid} className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${badgeClass}`}>
                            {pl?.name || pid}: {statusText}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}






















