"use client";

import React, { useEffect, useState } from "react";
import PwaStatusBar from "../../components/PwaStatusBar";
import {
  Shield,
  UserPlus,
  Trash2,
  Images,
  PlusCircle,
  CreditCard,
  ArrowRight,
  Lock,
} from "lucide-react";
import {
  AdminUser,
  PlayerRecord,
  getSavedAdminEmail,
  loadAdmins,
  loadGallery,
  loadPlayers,
  saveAdmins,
  saveGallery,
  savePlayers,
  CoachRecord,
  loadCoaches,
  saveCoach,
  deletePlayer,
  deleteCoach,
  setSavedAdminEmail,
} from "@/lib/academyStore";
import { SUPER_ADMIN_EMAIL, isSuperAdmin } from "@/config/admins";
import { ShowcaseItem } from "@/config/media";

export default function AdminPage() {
  const [activeEmail, setActiveEmail] = useState<string>("");
  const [adminPinInput, setAdminPinInput] = useState<string>("");
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(false);
  const [pinError, setPinError] = useState<string>("");
  const [admins, setAdmins] = useState<AdminUser[]>([]);
  const [newAdminEmail, setNewAdminEmail] = useState("");
  const [gallery, setGallery] = useState<ShowcaseItem[]>([]);
  const [players, setPlayers] = useState<PlayerRecord[]>([]);
  const [playerName, setPlayerName] = useState("");
  const [playerNumber, setPlayerNumber] = useState("");
  const [playerAgeGroup, setPlayerAgeGroup] = useState("تحت 14 سنة");
  const [playerPosition, setPlayerPosition] = useState("وسط");
  const [playerCoachName, setPlayerCoachName] = useState("كابتن أحمد");
  const [playerPhone, setPlayerPhone] = useState("");
  const [playerAvatarUrl, setPlayerAvatarUrl] = useState("");
  const [playerAccessCode, setPlayerAccessCode] = useState("");
  const [playerSubEnd, setPlayerSubEnd] = useState("2027-06-30");
  const [lastCreatedCode, setLastCreatedCode] = useState("");
  const [memberRole, setMemberRole] = useState<"PLAYER" | "COACH">("PLAYER");
  const [coachSpecialty, setCoachSpecialty] = useState("مدرب عام");
  const [coachesList, setCoachesList] = useState<CoachRecord[]>([]);
  const [notice, setNotice] = useState("");
  const [pushStatus, setPushStatus] = useState<{ vapidConfigured: boolean; subscribersCount: number; loading: boolean }>({ vapidConfigured: false, subscribersCount: 0, loading: true });

  const [imgTitle, setImgTitle] = useState("");
  const [imgTag, setImgTag] = useState("تدريبات");
  const [imgUrl, setImgUrl] = useState("");
  const [imgCaption, setImgCaption] = useState("");
  const [feedback, setFeedback] = useState("");
  const [mediaType, setMediaType] = useState<"image" | "video">("image");
  const [memberSearch, setMemberSearch] = useState("");
  const [subFilter, setSubFilter] = useState<"ALL" | "ACTIVE" | "EXPIRING" | "EXPIRED">("ALL");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [newAdminPin, setNewAdminPin] = useState("");
  const [confirmAdminPin, setConfirmAdminPin] = useState("");

    const refreshPushStatus = async () => {
    setPushStatus((prev) => ({ ...prev, loading: true }));
    try {
      const res = await fetch("/api/push", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data?.ok) {
        setPushStatus({
          vapidConfigured: Boolean(data.vapidConfigured),
          subscribersCount: Number(data.subscribersCount ?? 0),
          loading: false,
        });
        return;
      }
    } catch {
      // ignore network error
    }
    setPushStatus((prev) => ({ ...prev, loading: false }));
  };

  useEffect(() => {
    const savedEmail = getSavedAdminEmail();
    setActiveEmail(savedEmail);
    let active = true;
    (async () => {
      const [loadedAdmins, loadedGallery, loadedPlayers, loadedCoaches] = await Promise.all([
        loadAdmins(),
        loadGallery(),
        loadPlayers(),
        loadCoaches(),
        refreshPushStatus(),
      ]);
      if (!active) return;
      setAdmins(loadedAdmins);
      setGallery(loadedGallery as unknown as ShowcaseItem[]);
      setPlayers(loadedPlayers);
      setCoachesList(Array.isArray(loadedCoaches) ? loadedCoaches : []);
    })();
    const storedPin = typeof window !== "undefined" ? localStorage.getItem("sma_admin_pin") : null;
    const expectedAdminPin = (storedPin || process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026").trim();

  const generatePlayerCode = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SMA-${rand}`;
  };

  const handlePlayerPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPlayerAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim();
    if (!cleanName) {
      setFeedback("يرجى إدخال اسم اللاعب أولاً.");
      return;
    }

        if (memberRole === "COACH") {
      const coachCode = (playerAccessCode.trim() || `COACH-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
      const createdCoach: CoachRecord = await saveCoach({
        id: `c_${Date.now()}`,
        name: cleanName,
        specialty: coachSpecialty.trim() || "مدرب عام",
        ageGroup: playerAgeGroup.trim() || "جميع الفئات",
        phone: playerPhone.trim(),
        accessCode: coachCode,
      });
      setCoachesList((prev) => [createdCoach, ...prev.filter((c) => c.id !== createdCoach.id)]);
      setLastCreatedCode(createdCoach.accessCode);
      setPlayerName("");
      setPlayerPhone("");
      setPlayerAccessCode("");
      setNotice(`تم تسجيل المدرب ${cleanName} وإصدار الكود ${createdCoach.accessCode} ✓`);
      return;
    }
    const code = (playerAccessCode.trim() || generatePlayerCode()).toUpperCase();
    const numParsed = Number(playerNumber);
    const newPlayer: PlayerRecord = {
      id: `player-${Date.now()}`,
      name: cleanName,
      number: Number.isFinite(numParsed) && numParsed > 0 ? numParsed : undefined,
      ageGroup: playerAgeGroup.trim() || "تحت 14 سنة",
      position: playerPosition.trim() || "وسط",
      coachName: playerCoachName.trim() || undefined,
      phone: playerPhone.trim() || undefined,
      avatarUrl: playerAvatarUrl.trim() || undefined,
      accessCode: code,
      subscriptionStatus: "ACTIVE",
      subscriptionEnd: playerSubEnd || "2027-06-30",
      attendanceRate: 0,
      commitmentScore: 0,
      technicalRating: 0,
      physicalRating: 0,
      disciplineRating: 0,
      overallRating: 0,
      skills: {
        passing: 0,
        shooting: 0,
        dribbling: 0,
        pace: 0,
        defense: 0,
        tactics: 0,
        discipline: 0,
      },
      badges: ["مسجل حديثاً"],
      coachNotes: "تم تسجيل اللاعب وإصدار كود الدخول الخاص به.",
    };

    const nextPlayers = [newPlayer, ...players];
    setPlayers(nextPlayers);
    await savePlayers(nextPlayers);
    setLastCreatedCode(code);
    setPlayerName("");
    setPlayerNumber("");
    setPlayerPhone("");
    setPlayerAvatarUrl("");
    setPlayerAccessCode("");
    setFeedback(`تم حفظ اللاعب "${cleanName}" بنجاح. كود الدخول: ${code}`);
  };

  const handlePinUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === expectedAdminPin) {
      setAdminUnlocked(true);
      setActiveEmail(SUPER_ADMIN_EMAIL);
      setPinError("");
    } else {
      setAdminUnlocked(false);
      setPinError("الرمز السري غير صحيح.");
    }
  };

  return () => {
      active = false;
    };
  }, []);

  const isAuthorized = admins.some(
    (a) => a.email.toLowerCase() === activeEmail.trim().toLowerCase()
  );

  const handleSwitchEmail = (email: string) => {
    setActiveEmail(email);
    setSavedAdminEmail(email);
    setFeedback("");
  };

  const handleAddAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newAdminEmail.trim().toLowerCase();
    if (!clean || !clean.includes("@")) return;
    if (admins.some((a) => a.email.toLowerCase() === clean)) {
      setFeedback("هذا الإيميل مضاف كأدمن بالفعل.");
      return;
    }
    const updated: AdminUser[] = [
      ...admins,
      { email: clean, role: "ADMIN", addedAt: new Date().toISOString().slice(0, 10) },
    ];
    setAdmins(updated);
    saveAdmins(updated);
    setNewAdminEmail("");
    setFeedback(`تمت إضافة ${clean} كأدمن بنجاح.`);
  };

  const handleRemoveAdmin = (email: string) => {
    if (isSuperAdmin(email)) return;
    const updated = admins.filter((a) => a.email.toLowerCase() !== email.toLowerCase());
    setAdmins(updated);
    saveAdmins(updated);
    setFeedback(`تمت إزالة صلاحية الأدمن عن ${email}.`);
  };

  const handleGalleryFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.type.startsWith("video/")) {
      setMediaType("video");
      if (file.size > 4 * 1024 * 1024) {
        setFeedback("يفضل استخدام رابط فيديو مباشر أو YouTube للملفات الكبيرة، وتم اختيار وضع الفيديو.");
      }
    } else {
      setMediaType("image");
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImgUrl(reader.result);
        if (!imgTitle.trim()) {
          setImgTitle(file.name.replace(/\.[^/.]+$/, ""));
        }
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddGalleryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgTitle.trim() || !imgUrl.trim()) return;
    const rawUrl = imgUrl.trim();
    const isVideoLink =
      mediaType === "video" ||
      /\.(mp4|webm|ogg|mov)(\?.*)?$/i.test(rawUrl) ||
      /(youtube\.com|youtu\.be|vimeo\.com)/i.test(rawUrl) ||
      rawUrl.startsWith("data:video/");

    const newItem = {
      id: `g_${Date.now()}`,
      title: imgTitle.trim(),
      tag: imgTag.trim() || (isVideoLink ? "فيديو" : "الأكاديمية"),
      type: isVideoLink ? "video" : "image",
      mediaType: isVideoLink ? "video" : "image",
      imageUrl: rawUrl,
      videoUrl: isVideoLink ? rawUrl : undefined,
      caption:
        imgCaption.trim() ||
        (isVideoLink
          ? "فيديو من تدريبات وأنشطة Almadinah Academy"
          : "لقطة من أنشطة Almadinah Academy بحي الروابي"),
    } as unknown as ShowcaseItem;

    const updated = [newItem, ...gallery];
    setGallery(updated);
    saveGallery(updated);
    setImgTitle("");
    setImgUrl("");
    setImgCaption("");
    setMediaType("image");
    setFeedback(isVideoLink ? "تمت إضافة الفيديو إلى الجاليري بنجاح." : "تمت إضافة صورة العرض الجديدة بنجاح.");
  };

    const handleRefreshAll = async () => {
    setIsRefreshing(true);
    try {
      const [loadedAdmins, loadedGallery, loadedPlayers, loadedCoaches] = await Promise.all([
        loadAdmins(),
        loadGallery(),
        loadPlayers(),
        loadCoaches(),
        refreshPushStatus(),
      ]);
      setAdmins(loadedAdmins);
      setGallery(loadedGallery as unknown as ShowcaseItem[]);
      setPlayers(loadedPlayers);
      setCoachesList(Array.isArray(loadedCoaches) ? loadedCoaches : []);
      setFeedback("تم تحديث جميع البيانات من قاعدة البيانات ✓");
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleDeleteGalleryItem = (id: string) => {
    const updated = gallery.filter((item) => item.id !== id);
    setGallery(updated);
    saveGallery(updated);
    setFeedback("تم حذف الصورة من معرض العرض.");
  };

    const handleExportSubscriptionsCsv = () => {
    const headers = [
      "اسم اللاعب",
      "الفئة العمرية",
      "المركز",
      "كود الدخول",
      "حالة الاشتراك",
      "تاريخ الانتهاء",
      "الاشتراك الشهري (ريال)",
    ];
    const rows = players.map((p) => {
      const statusLabel =
        p.subscriptionStatus === "ACTIVE"
          ? "ساري"
          : p.subscriptionStatus === "EXPIRING"
          ? "قارب على الانتهاء"
          : "منتهي";
      return [
        p.name || "",
        p.ageGroup || "",
        p.position || "",
        p.accessCode || "",
        statusLabel,
        p.subscriptionEnd || "",
        "100",
      ];
    });

    const escapeCsv = (val: unknown) => {
      const s = String(val ?? "").replace(/"/g, '""');
      return `"${s}"`;
    };

    const csvContent = [headers, ...rows]
      .map((r) => r.map(escapeCsv).join(","))
      .join("\r\n");

    const blob = new Blob(["\uFEFF" + csvContent], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `almadinah-academy-subscriptions-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleCycleSubscription = (playerId: string) => {
    const order: PlayerRecord["subscriptionStatus"][] = ["ACTIVE", "EXPIRING", "EXPIRED"];
    const updated = players.map((p) => {
      if (p.id !== playerId) return p;
      const next = order[(order.indexOf(p.subscriptionStatus) + 1) % order.length];
      return { ...p, subscriptionStatus: next };
    });
    setPlayers(updated);
    savePlayers(updated);
  };

  const storedPin = typeof window !== "undefined" ? localStorage.getItem("sma_admin_pin") : null;
    const expectedAdminPin = (storedPin || process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026").trim();

  const generatePlayerCode = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SMA-${rand}`;
  };

  const handlePlayerPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPlayerAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim();
    if (!cleanName) {
      setFeedback("يرجى إدخال اسم اللاعب أولاً.");
      return;
    }

        if (memberRole === "COACH") {
      const coachCode = (playerAccessCode.trim() || `COACH-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
      const createdCoach: CoachRecord = await saveCoach({
        id: `c_${Date.now()}`,
        name: cleanName,
        specialty: coachSpecialty.trim() || "مدرب عام",
        ageGroup: playerAgeGroup.trim() || "جميع الفئات",
        phone: playerPhone.trim(),
        accessCode: coachCode,
      });
      setCoachesList((prev) => [createdCoach, ...prev.filter((c) => c.id !== createdCoach.id)]);
      setLastCreatedCode(createdCoach.accessCode);
      setPlayerName("");
      setPlayerPhone("");
      setPlayerAccessCode("");
      setNotice(`تم تسجيل المدرب ${cleanName} وإصدار الكود ${createdCoach.accessCode} ✓`);
      return;
    }
    const code = (playerAccessCode.trim() || generatePlayerCode()).toUpperCase();
    const numParsed = Number(playerNumber);
    const newPlayer: PlayerRecord = {
      id: `player-${Date.now()}`,
      name: cleanName,
      number: Number.isFinite(numParsed) && numParsed > 0 ? numParsed : undefined,
      ageGroup: playerAgeGroup.trim() || "تحت 14 سنة",
      position: playerPosition.trim() || "وسط",
      coachName: playerCoachName.trim() || undefined,
      phone: playerPhone.trim() || undefined,
      avatarUrl: playerAvatarUrl.trim() || undefined,
      accessCode: code,
      subscriptionStatus: "ACTIVE",
      subscriptionEnd: playerSubEnd || "2027-06-30",
      attendanceRate: 0,
      commitmentScore: 0,
      technicalRating: 0,
      physicalRating: 0,
      disciplineRating: 0,
      overallRating: 0,
      skills: {
        passing: 0,
        shooting: 0,
        dribbling: 0,
        pace: 0,
        defense: 0,
        tactics: 0,
        discipline: 0,
      },
      badges: ["مسجل حديثاً"],
      coachNotes: "تم تسجيل اللاعب وإصدار كود الدخول الخاص به.",
    };

    const nextPlayers = [newPlayer, ...players];
    setPlayers(nextPlayers);
    await savePlayers(nextPlayers);
    setLastCreatedCode(code);
    setPlayerName("");
    setPlayerNumber("");
    setPlayerPhone("");
    setPlayerAvatarUrl("");
    setPlayerAccessCode("");
    setFeedback(`تم حفظ اللاعب "${cleanName}" بنجاح. كود الدخول: ${code}`);
  };

  const handlePinUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === expectedAdminPin) {
      setAdminUnlocked(true);
      setActiveEmail(SUPER_ADMIN_EMAIL);
      setPinError("");
    } else {
      setAdminUnlocked(false);
      setPinError("الرمز السري غير صحيح.");
    }
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 p-4 md:p-8 space-y-8">
      <div className="max-w-6xl mx-auto px-4 pt-3"><PwaStatusBar /></div>
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/90 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-emerald-500/15 to-amber-500/15 border border-emerald-500/30 text-amber-300 flex items-center justify-center shadow-md shadow-black/25">
            <Shield className="w-6 h-6" />
          </div>
          <div className="space-y-0.5">
            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              Almadinah Academy
            </span>
            <h1 className="text-xl md:text-2xl font-black text-white">لوحة الإدارة</h1>
            <p className="text-xs text-slate-400">إدارة الصلاحيات، صور العرض، واشتراكات اللاعبين</p>
          </div>
        </div>

        <a
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800/90 hover:bg-slate-700 border border-slate-700/80 text-sm font-bold transition"
        >
          <ArrowRight className="w-4 h-4" />
          العودة للرئيسية
        </a>
      </div>

      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 bg-gradient-to-br from-slate-900/95 via-slate-900/85 to-slate-950 border border-slate-800/90 hover:border-emerald-500/25 rounded-2xl p-4 md:p-5 shadow-lg shadow-black/25 transition">
        <div>
          <p className="text-xs text-amber-400 font-bold">دخول الإدارة الآمن</p>
          <p className="text-xs text-slate-400">
            أدخل رمز الدخول السري الخاص بالإدارة للوصول إلى لوحة التحكم.
          </p>
        </div>
        <form onSubmit={handlePinUnlock} className="flex flex-wrap items-center gap-2">
          <input
            type="password"
            value={adminPinInput}
            onChange={(e) => setAdminPinInput(e.target.value)}
            placeholder="أدخل رمز الإدارة السري"
            className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-amber-300 text-xs font-bold transition"
          >
            {adminUnlocked ? "تم التحقق ✓" : "دخول الإدارة"}
          </button>
        </form>
      </div>

      {feedback && (
        <div className="max-w-6xl mx-auto px-4 py-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-bold">
          {feedback}
        </div>
      )}

      {!adminUnlocked ? (
        <div className="max-w-xl mx-auto bg-[#111827] border border-red-900/60 rounded-2xl p-8 text-center space-y-3">
          <Lock className="w-10 h-10 text-red-400 mx-auto" />
          <h2 className="text-lg font-extrabold text-white">لوحة الإدارة محمية</h2>
          <p className="text-sm text-slate-400">
            {pinError || "أدخل الرمز السري للإدارة في الأعلى لفتح لوحة التحكم."}
          </p>
        </div>
      ) : (
        <div className="max-w-6xl mx-auto space-y-10">          {notice && (
            <div className="px-4 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
              {notice}
            </div>
          )}
          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-extrabold text-white">{memberRole === "COACH" ? "إضافة مدرب جديد وإصدار كود الدخول" : "إضافة لاعب جديد وإصدار كود الدخول"}</h2>
                          <div className="flex items-center gap-2 bg-[#0B1120] p-1.5 rounded-xl border border-slate-800 w-fit">
              <button
                type="button"
                onClick={() => setMemberRole("PLAYER")}
                className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  memberRole === "PLAYER" ? "bg-emerald-600 text-white" : "text-slate-400 hover:text-white"
                }`}
              >
                تسجيل لاعب جديد
              </button>
              <button
                type="button"
                onClick={() => setMemberRole("COACH")}
                className={`px-4 py-1.5 rounded-lg text-xs font-extrabold transition ${
                  memberRole === "COACH" ? "bg-amber-500 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                تسجيل مدرب جديد
              </button>
            </div>
              </div>
              {lastCreatedCode && (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                  آخر كود دخول: <span className="font-mono tracking-wider">{lastCreatedCode}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleAddPlayer} className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {memberRole === "COACH" && (
                <input
                  type="text"
                  value={coachSpecialty}
                  onChange={(e) => setCoachSpecialty(e.target.value)}
                  placeholder="تخصص المدرب (مثال: لياقة / حراس / فني)"
                  className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-amber-500/40 text-sm text-white focus:outline-none focus:border-amber-400"
                />
              )}
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder={memberRole === "COACH" ? "اسم المدرب الكامل *" : "اسم اللاعب الكامل *"}
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              {memberRole === "PLAYER" && (<input
                type="number"
                value={playerNumber}
                onChange={(e) => setPlayerNumber(e.target.value)}
                placeholder="رقم القميص (مثال: 10)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />)}
              <input
                type="text"
                value={playerAgeGroup}
                onChange={(e) => setPlayerAgeGroup(e.target.value)}
                placeholder="الفئة العمرية (مثال: تحت 14 سنة)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              {memberRole === "PLAYER" && (<input
                type="text"
                value={playerPosition}
                onChange={(e) => setPlayerPosition(e.target.value)}
                placeholder="المركز (مثال: وسط / مهاجم)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />)}
              {memberRole === "PLAYER" && (<input
                type="text"
                value={playerCoachName}
                onChange={(e) => setPlayerCoachName(e.target.value)}
                placeholder="اسم المدرب المسؤول"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />)}
              <input
                type="text"
                value={playerPhone}
                onChange={(e) => setPlayerPhone(e.target.value)}
                placeholder="رقم الجوال / ولي الأمر"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerAccessCode}
                onChange={(e) => setPlayerAccessCode(e.target.value)}
                placeholder="كود الدخول (يُنشأ تلقائياً إذا تُرك فارغاً)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              {memberRole === "PLAYER" && (<input
                type="date"
                value={playerSubEnd}
                onChange={(e) => setPlayerSubEnd(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />)}
              {memberRole === "PLAYER" && (<label className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-dashed border-slate-600 hover:border-emerald-400 text-xs text-slate-300 flex items-center justify-center cursor-pointer transition">
                <span>رفع صورة اللاعب من الجهاز</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePlayerPhotoFile}
                  className="hidden"
                />
              </label>)}

              {memberRole === "PLAYER" ? (<div className="md:col-span-3 flex flex-wrap items-center justify-between gap-4">
                <input
                  type="text"
                  value={playerAvatarUrl}
                  onChange={(e) => setPlayerAvatarUrl(e.target.value)}
                  placeholder="أو ضع رابط صورة مباشر (https://...)"
                  className="flex-1 min-w-[240px] px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
                />
                {playerAvatarUrl && (
                  <img
                    src={playerAvatarUrl}
                    alt="معاينة صورة اللاعب"
                    className="w-12 h-12 rounded-xl object-cover border border-slate-700"
                  />
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-sm font-bold transition"
                >
                  <UserPlus className="w-4 h-4" />
                  حفظ اللاعب وإصدار الكود
                </button>
              </div>
              ) : (
                <div className="md:col-span-3 flex justify-end">
                  <button type="submit" className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold transition">
                    <UserPlus className="w-4 h-4" />
                    حفظ المدرب وإصدار الكود
                  </button>
                </div>
              )}
            </form>
          </section>

                    <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-white">تغيير باسورد (PIN) دخول لوحة الإدارة</h2>
            <p className="text-xs text-slate-400">
              يمكنك تحديث رمز الدخول الإداري ليُستخدم عند قفل وفتح لوحة الإدارة على هذا الجهاز.
            </p>
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="password"
                value={newAdminPin}
                onChange={(e) => setNewAdminPin(e.target.value)}
                placeholder="الباسورد / الرمز الجديد *"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="password"
                value={confirmAdminPin}
                onChange={(e) => setConfirmAdminPin(e.target.value)}
                placeholder="تأكيد الباسورد الجديد *"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <button
                type="button"
                onClick={() => {
                  const trimmed = newAdminPin.trim();
                  if (trimmed.length < 4) {
                    setFeedback("يرجى إدخال باسورد لا يقل عن 4 أحرف أو أرقام.");
                    return;
                  }
                  if (trimmed !== confirmAdminPin.trim()) {
                    setFeedback("الباسورد وتأكيد الباسورد غير متطابقين.");
                    return;
                  }
                  localStorage.setItem("sma_admin_pin", trimmed);
                  setNewAdminPin("");
                  setConfirmAdminPin("");
                  setFeedback("تم تحديث باسورد دخول لوحة الإدارة بنجاح ✓");
                }}
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-extrabold transition"
              >
                حفظ الباسورد الجديد
              </button>
            </div>
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-base font-extrabold text-white">المدربون المسجلون وأكواد الدخول</h2>
            {coachesList.length === 0 ? (
              <p className="text-xs text-slate-400">لا يوجد مدربون مسجلون بعد.</p>
            ) : (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                {coachesList.filter((c) => !memberSearch.trim() || [c.name, c.accessCode, c.specialty, c.ageGroup].filter(Boolean).join(" ").toLowerCase().includes(memberSearch.trim().toLowerCase())).map((c) => (
                  <div key={c.id} className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{c.name}</p>
                      <p className="text-xs text-slate-400">{c.specialty} • {c.ageGroup}</p>
                      <p className="text-xs font-mono text-amber-400 mt-1">الكود: {c.accessCode}</p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      {c.accessCode && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              navigator.clipboard.writeText(c.accessCode || "");
                              setNotice(`تم نسخ كود المدرب ${c.name}: ${c.accessCode} ✓`);
                              setTimeout(() => setNotice(""), 2500);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-amber-950/60 hover:bg-amber-900/60 text-amber-300 text-xs font-bold"
                        >
                          نسخ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          if (confirmDeleteId !== `coach_${c.id}`) {
                            setConfirmDeleteId(`coach_${c.id}`);
                            setFeedback(`اضغط "تأكيد حذف" مرة أخرى لحذف المدرب ${c.name}`);
                            return;
                          }
                          await deleteCoach(c.id);
                          setCoachesList((prev) => prev.filter((item) => item.id !== c.id));
                          setConfirmDeleteId(null);
                          setFeedback(`تم حذف المدرب ${c.name} نهائياً ✓`);
                        }}
                        className={`px-2.5 py-1.5 rounded-lg text-xs font-bold transition ${
                          confirmDeleteId === `coach_${c.id}`
                            ? "bg-rose-600 text-white"
                            : "bg-rose-950/60 hover:bg-rose-900/60 text-rose-300"
                        }`}
                      >
                        {confirmDeleteId === `coach_${c.id}` ? "تأكيد حذف" : "حذف"}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

                    <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-base font-extrabold text-white">اللاعبون المسجلون وأكواد الدخول</h2>
              <span className="text-xs text-slate-400">الإجمالي: {players.length}</span>
            </div>

            {players.length === 0 ? (
              <p className="text-xs text-slate-400">لا يوجد لاعبون مسجلون بعد.</p>
            ) : (
              <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
                {players.filter((p) => !memberSearch.trim() || [p.name, p.accessCode, p.position, p.ageGroup].filter(Boolean).join(" ").toLowerCase().includes(memberSearch.trim().toLowerCase())).map((p) => (
                  <div key={p.id} className="bg-[#0B1120] border border-slate-800 rounded-xl p-4 flex items-start justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <p className="text-sm font-bold text-white truncate">{p.name}</p>
                      <p className="text-xs text-slate-400">
                        {p.ageGroup} • {p.position}{p.number ? ` • #${p.number}` : ""}
                      </p>
                      <p className="text-xs font-mono text-emerald-400 pt-0.5">
                        الكود: {p.accessCode || "—"}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5 shrink-0">
                      {p.accessCode && (
                        <button
                          type="button"
                          onClick={() => {
                            if (typeof navigator !== "undefined" && navigator.clipboard) {
                              navigator.clipboard.writeText(p.accessCode || "");
                              setNotice(`تم نسخ كود اللاعب ${p.name}: ${p.accessCode} ✓`);
                              setTimeout(() => setNotice(""), 2500);
                            }
                          }}
                          className="px-2.5 py-1 rounded-lg bg-emerald-950/60 hover:bg-emerald-900/60 text-emerald-300 text-xs font-bold"
                        >
                          نسخ
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          await deletePlayer(p.id);
                          setPlayers((prev) => prev.filter((item) => item.id !== p.id));
                          setNotice(`تم حذف اللاعب ${p.name} ✓`);
                          setTimeout(() => setNotice(""), 2500);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900/60 text-rose-300 text-xs font-bold"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              متابعة اشتراكات اللاعبين (اضغط على الحالة لتبديلها)
            </h2>

                          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-extrabold">
                  <button
                    type="button"
                    onClick={() => setSubFilter("ALL")}
                    className={`px-3 py-1.5 rounded-xl border transition ${
                      subFilter === "ALL"
                        ? "bg-slate-200 text-slate-950 border-slate-200"
                        : "bg-slate-900 text-slate-300 border-slate-700 hover:text-white"
                    }`}
                  >
                    الكل ({players.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubFilter("ACTIVE")}
                    className={`px-3 py-1.5 rounded-xl border transition ${
                      subFilter === "ACTIVE"
                        ? "bg-emerald-400 text-slate-950 border-emerald-400"
                        : "bg-emerald-500/10 text-emerald-300 border-emerald-500/30"
                    }`}
                  >
                    ساري ({players.filter((p) => p.subscriptionStatus === "ACTIVE").length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubFilter("EXPIRING")}
                    className={`px-3 py-1.5 rounded-xl border transition ${
                      subFilter === "EXPIRING"
                        ? "bg-amber-400 text-slate-950 border-amber-400"
                        : "bg-amber-500/10 text-amber-300 border-amber-500/30"
                    }`}
                  >
                    قارب على الانتهاء ({players.filter((p) => p.subscriptionStatus === "EXPIRING").length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSubFilter("EXPIRED")}
                    className={`px-3 py-1.5 rounded-xl border transition ${
                      subFilter === "EXPIRED"
                        ? "bg-rose-400 text-slate-950 border-rose-400"
                        : "bg-rose-500/10 text-rose-300 border-rose-500/30"
                    }`}
                  >
                    منتهي ({players.filter((p) => p.subscriptionStatus === "EXPIRED").length})
                  </button>
                </div>
                <button
                  type="button"
                  onClick={handleExportSubscriptionsCsv}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-extrabold transition"
                >
                  تصدير اشتراكات CSV
                </button>
              </div>
              <div className="overflow-x-auto">
              <table className="w-full text-right text-sm">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400 text-xs">
                    <th className="py-3 px-3">اللاعب</th>
                    <th className="py-3 px-3">الفئة</th>
                    <th className="py-3 px-3">تاريخ الانتهاء</th>
                    <th className="py-3 px-3">الحالة</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {players.filter((p) => !memberSearch.trim() || [p.name, p.accessCode, p.position, p.ageGroup].filter(Boolean).join(" ").toLowerCase().includes(memberSearch.trim().toLowerCase())).map((p) => {
                    const badgeStyle =
                      p.subscriptionStatus === "ACTIVE"
                        ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                        : p.subscriptionStatus === "EXPIRING"
                        ? "bg-amber-500/15 text-amber-300 border-amber-500/30"
                        : "bg-red-500/15 text-red-300 border-red-500/30";

                    const label =
                      p.subscriptionStatus === "ACTIVE"
                        ? "ساري"
                        : p.subscriptionStatus === "EXPIRING"
                        ? "قارب على الانتهاء"
                        : "منتهي";

                    const storedPin = typeof window !== "undefined" ? localStorage.getItem("sma_admin_pin") : null;
    const expectedAdminPin = (storedPin || process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026").trim();

  const generatePlayerCode = () => {
    const rand = Math.floor(1000 + Math.random() * 9000);
    return `SMA-${rand}`;
  };

  const handlePlayerPhotoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setPlayerAvatarUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAddPlayer = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = playerName.trim();
    if (!cleanName) {
      setFeedback("يرجى إدخال اسم اللاعب أولاً.");
      return;
    }

        if (memberRole === "COACH") {
      const coachCode = (playerAccessCode.trim() || `COACH-${Math.floor(1000 + Math.random() * 9000)}`).toUpperCase();
      const createdCoach: CoachRecord = await saveCoach({
        id: `c_${Date.now()}`,
        name: cleanName,
        specialty: coachSpecialty.trim() || "مدرب عام",
        ageGroup: playerAgeGroup.trim() || "جميع الفئات",
        phone: playerPhone.trim(),
        accessCode: coachCode,
      });
      setCoachesList((prev) => [createdCoach, ...prev.filter((c) => c.id !== createdCoach.id)]);
      setLastCreatedCode(createdCoach.accessCode);
      setPlayerName("");
      setPlayerPhone("");
      setPlayerAccessCode("");
      setNotice(`تم تسجيل المدرب ${cleanName} وإصدار الكود ${createdCoach.accessCode} ✓`);
      return;
    }
    const code = (playerAccessCode.trim() || generatePlayerCode()).toUpperCase();
    const numParsed = Number(playerNumber);
    const newPlayer: PlayerRecord = {
      id: `player-${Date.now()}`,
      name: cleanName,
      number: Number.isFinite(numParsed) && numParsed > 0 ? numParsed : undefined,
      ageGroup: playerAgeGroup.trim() || "تحت 14 سنة",
      position: playerPosition.trim() || "وسط",
      coachName: playerCoachName.trim() || undefined,
      phone: playerPhone.trim() || undefined,
      avatarUrl: playerAvatarUrl.trim() || undefined,
      accessCode: code,
      subscriptionStatus: "ACTIVE",
      subscriptionEnd: playerSubEnd || "2027-06-30",
      attendanceRate: 0,
      commitmentScore: 0,
      technicalRating: 0,
      physicalRating: 0,
      disciplineRating: 0,
      overallRating: 0,
      skills: {
        passing: 0,
        shooting: 0,
        dribbling: 0,
        pace: 0,
        defense: 0,
        tactics: 0,
        discipline: 0,
      },
      badges: ["مسجل حديثاً"],
      coachNotes: "تم تسجيل اللاعب وإصدار كود الدخول الخاص به.",
    };

    const nextPlayers = [newPlayer, ...players];
    setPlayers(nextPlayers);
    await savePlayers(nextPlayers);
    setLastCreatedCode(code);
    setPlayerName("");
    setPlayerNumber("");
    setPlayerPhone("");
    setPlayerAvatarUrl("");
    setPlayerAccessCode("");
    setFeedback(`تم حفظ اللاعب "${cleanName}" بنجاح. كود الدخول: ${code}`);
  };

  const handlePinUnlock = (e: React.FormEvent) => {
    e.preventDefault();
    if (adminPinInput.trim() === expectedAdminPin) {
      setAdminUnlocked(true);
      setActiveEmail(SUPER_ADMIN_EMAIL);
      setPinError("");
    } else {
      setAdminUnlocked(false);
      setPinError("الرمز السري غير صحيح.");
    }
  };

  return (
                      <tr key={p.id}>
                        <td className="py-3 px-3 font-bold text-white">{p.name}</td>
                        <td className="py-3 px-3 text-slate-300">{p.ageGroup}</td>
                        <td className="py-3 px-3 text-slate-400">{p.subscriptionEnd}</td>
                        <td className="py-3 px-3">
                          <button
                            type="button"
                            onClick={() => handleCycleSubscription(p.id)}
                            className={`px-3 py-1 rounded-full text-xs font-bold border ${badgeStyle}`}
                          >
                            {label}
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
























