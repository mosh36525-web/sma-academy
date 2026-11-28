"use client";

import React, { useEffect, useState } from "react";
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

  const [imgTitle, setImgTitle] = useState("");
  const [imgTag, setImgTag] = useState("تدريبات");
  const [imgUrl, setImgUrl] = useState("");
  const [imgCaption, setImgCaption] = useState("");
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const savedEmail = getSavedAdminEmail();
    setActiveEmail(savedEmail);
    let active = true;
    (async () => {
      const [loadedAdmins, loadedGallery, loadedPlayers] = await Promise.all([
        loadAdmins(),
        loadGallery(),
        loadPlayers(),
      ]);
      if (!active) return;
      setAdmins(loadedAdmins);
      setGallery(loadedGallery as unknown as ShowcaseItem[]);
      setPlayers(loadedPlayers);
    })();
    const expectedAdminPin = (
    process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026"
  ).trim();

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
      attendanceRate: 100,
      commitmentScore: 100,
      technicalRating: 7.5,
      physicalRating: 7.5,
      disciplineRating: 8.0,
      overallRating: 7.7,
      skills: {
        passing: 75,
        shooting: 72,
        dribbling: 76,
        pace: 78,
        defense: 70,
        tactics: 74,
        discipline: 85,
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

  const handleAddGalleryItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!imgTitle.trim() || !imgUrl.trim()) return;
    const newItem: ShowcaseItem = {
      id: `g_${Date.now()}`,
      title: imgTitle.trim(),
      tag: imgTag.trim() || "الأكاديمية",
      imageUrl: imgUrl.trim(),
      caption: imgCaption.trim() || "لقطة من أنشطة أكاديمية المدينة الرياضية بحي الروابي",
    };
    const updated = [newItem, ...gallery];
    setGallery(updated);
    saveGallery(updated);
    setImgTitle("");
    setImgUrl("");
    setImgCaption("");
    setFeedback("تمت إضافة صورة العرض الجديدة بنجاح.");
  };

  const handleDeleteGalleryItem = (id: string) => {
    const updated = gallery.filter((item) => item.id !== id);
    setGallery(updated);
    saveGallery(updated);
    setFeedback("تم حذف الصورة من معرض العرض.");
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

  const expectedAdminPin = (
    process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026"
  ).trim();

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
      attendanceRate: 100,
      commitmentScore: 100,
      technicalRating: 7.5,
      physicalRating: 7.5,
      disciplineRating: 8.0,
      overallRating: 7.7,
      skills: {
        passing: 75,
        shooting: 72,
        dribbling: 76,
        pace: 78,
        defense: 70,
        tactics: 74,
        discipline: 85,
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
      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="flex items-center gap-3">
          <div className="w-11 h-11 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 flex items-center justify-center">
            <Shield className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl md:text-2xl font-black text-white">لوحة الإدارة • أكاديمية المدينة</h1>
            <p className="text-xs text-slate-400">إدارة الصلاحيات، صور العرض، واشتراكات اللاعبين</p>
          </div>
        </div>

        <a
          href="/"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-sm font-bold transition"
        >
          <ArrowRight className="w-4 h-4" />
          العودة للرئيسية
        </a>
      </div>

      <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-4 bg-[#111827] border border-slate-800 rounded-2xl p-4">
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
        <div className="max-w-6xl mx-auto space-y-10">
          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-extrabold text-white">إضافة لاعب جديد وإصدار كود الدخول</h2>
              </div>
              {lastCreatedCode && (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                  آخر كود دخول: <span className="font-mono tracking-wider">{lastCreatedCode}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleAddPlayer} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="اسم اللاعب الكامل *"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="number"
                value={playerNumber}
                onChange={(e) => setPlayerNumber(e.target.value)}
                placeholder="رقم القميص (مثال: 10)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerAgeGroup}
                onChange={(e) => setPlayerAgeGroup(e.target.value)}
                placeholder="الفئة العمرية (مثال: تحت 14 سنة)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerPosition}
                onChange={(e) => setPlayerPosition(e.target.value)}
                placeholder="المركز (مثال: وسط / مهاجم)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerCoachName}
                onChange={(e) => setPlayerCoachName(e.target.value)}
                placeholder="اسم المدرب المسؤول"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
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
              <input
                type="date"
                value={playerSubEnd}
                onChange={(e) => setPlayerSubEnd(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <label className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-dashed border-slate-600 hover:border-emerald-400 text-xs text-slate-300 flex items-center justify-center cursor-pointer transition">
                <span>رفع صورة اللاعب من الجهاز</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePlayerPhotoFile}
                  className="hidden"
                />
              </label>

              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-4">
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
            </form>
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-amber-400" />
                إدارة صلاحيات الأدمن
              </h2>
              <span className="text-xs text-slate-400">يمكنك إضافة أدمن جدد في أي وقت من هنا</span>
            </div>

            <form onSubmit={handleAddAdmin} className="flex flex-col sm:flex-row gap-3">
              <input
                type="email"
                required
                value={newAdminEmail}
                onChange={(e) => setNewAdminEmail(e.target.value)}
                placeholder="إيميل الأدمن الجديد (مثال: coach@example.com)"
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
              />
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#881337] hover:bg-[#9F1239] text-white text-sm font-bold transition"
              >
                إضافة أدمن
              </button>
            </form>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {admins.map((admin) => (
                <div
                  key={admin.email}
                  className="flex items-center justify-between gap-2 bg-[#0B1120] border border-slate-800 rounded-xl px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-white truncate">{admin.email}</p>
                    <p className="text-[11px] text-amber-400">
                      {admin.role === "SUPER_ADMIN" ? "الأدمن الرئيسي" : "أدمن إضافي"}
                    </p>
                  </div>
                  {!isSuperAdmin(admin.email) && (
                    <button
                      type="button"
                      onClick={() => handleRemoveAdmin(admin.email)}
                      className="p-2 rounded-lg text-red-400 hover:bg-red-950/50 transition"
                      title="حذف الأدمن"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-emerald-400" />
                <h2 className="text-base font-extrabold text-white">إضافة لاعب جديد وإصدار كود الدخول</h2>
              </div>
              {lastCreatedCode && (
                <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-xs font-bold">
                  آخر كود دخول: <span className="font-mono tracking-wider">{lastCreatedCode}</span>
                </div>
              )}
            </div>

            <form onSubmit={handleAddPlayer} className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <input
                type="text"
                value={playerName}
                onChange={(e) => setPlayerName(e.target.value)}
                placeholder="اسم اللاعب الكامل *"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="number"
                value={playerNumber}
                onChange={(e) => setPlayerNumber(e.target.value)}
                placeholder="رقم القميص (مثال: 10)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerAgeGroup}
                onChange={(e) => setPlayerAgeGroup(e.target.value)}
                placeholder="الفئة العمرية (مثال: تحت 14 سنة)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerPosition}
                onChange={(e) => setPlayerPosition(e.target.value)}
                placeholder="المركز (مثال: وسط / مهاجم)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <input
                type="text"
                value={playerCoachName}
                onChange={(e) => setPlayerCoachName(e.target.value)}
                placeholder="اسم المدرب المسؤول"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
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
              <input
                type="date"
                value={playerSubEnd}
                onChange={(e) => setPlayerSubEnd(e.target.value)}
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-emerald-400"
              />
              <label className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-dashed border-slate-600 hover:border-emerald-400 text-xs text-slate-300 flex items-center justify-center cursor-pointer transition">
                <span>رفع صورة اللاعب من الجهاز</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePlayerPhotoFile}
                  className="hidden"
                />
              </label>

              <div className="md:col-span-3 flex flex-wrap items-center justify-between gap-4">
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
            </form>
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-5">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <Images className="w-5 h-5 text-amber-400" />
              إدارة صور العرض في الموقع
            </h2>

            <form onSubmit={handleAddGalleryItem} className="grid md:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={imgTitle}
                onChange={(e) => setImgTitle(e.target.value)}
                placeholder="عنوان الصورة (مثال: تمرين اللياقة المسائي)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
              />
              <input
                type="text"
                value={imgTag}
                onChange={(e) => setImgTag(e.target.value)}
                placeholder="الوسم (مثال: تدريبات / مباريات)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
              />
              <input
                type="url"
                required
                value={imgUrl}
                onChange={(e) => setImgUrl(e.target.value)}
                placeholder="رابط الصورة المباشر (https://...)"
                className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={imgCaption}
                  onChange={(e) => setImgCaption(e.target.value)}
                  placeholder="وصف مختصر للصورة"
                  className="flex-1 px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white"
                />
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-sm font-extrabold transition"
                >
                  <PlusCircle className="w-4 h-4" />
                  إضافة
                </button>
              </div>
            </form>

            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-4">
              {gallery.map((item) => (
                <div key={item.id} className="bg-[#0B1120] border border-slate-800 rounded-xl overflow-hidden">
                  <img src={item.imageUrl} alt={item.title} className="w-full h-36 object-cover" />
                  <div className="p-3.5 flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-xs text-slate-400 line-clamp-1">{item.caption}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteGalleryItem(item.id)}
                      className="p-1.5 rounded-lg text-red-400 hover:bg-red-950/50"
                      title="حذف الصورة"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="bg-[#111827] border border-slate-800 rounded-2xl p-6 space-y-4">
            <h2 className="text-lg font-extrabold text-white flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-emerald-400" />
              متابعة اشتراكات اللاعبين (اضغط على الحالة لتبديلها)
            </h2>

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
                  {players.map((p) => {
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

                    const expectedAdminPin = (
    process.env.NEXT_PUBLIC_ADMIN_PIN || "SMA-ADMIN-2026"
  ).trim();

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
      attendanceRate: 100,
      commitmentScore: 100,
      technicalRating: 7.5,
      physicalRating: 7.5,
      disciplineRating: 8.0,
      overallRating: 7.7,
      skills: {
        passing: 75,
        shooting: 72,
        dribbling: 76,
        pace: 78,
        defense: 70,
        tactics: 74,
        discipline: 85,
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






