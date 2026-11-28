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

      <div className="max-w-6xl mx-auto bg-[#111827] border border-slate-800 rounded-2xl p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs text-amber-400 font-bold">البريد الإلكتروني الحالي للتحقق من صلاحية الإدارة:</p>
          <p className="text-xs text-slate-400">
            الأدمن الأساسي المعتمد مبدئياً: <span className="text-white font-semibold">{SUPER_ADMIN_EMAIL}</span>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            type="email"
            value={activeEmail}
            onChange={(e) => handleSwitchEmail(e.target.value)}
            placeholder="أدخل إيميل الأدمن"
            className="px-4 py-2.5 rounded-xl bg-[#0B1120] border border-slate-700 text-sm text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            onClick={() => handleSwitchEmail(SUPER_ADMIN_EMAIL)}
            className="px-3.5 py-2.5 rounded-xl bg-amber-500/20 border border-amber-500/40 text-amber-300 text-xs font-bold"
          >
            دخول بحسابك الرئيسي
          </button>
        </div>
      </div>

      {feedback && (
        <div className="max-w-6xl mx-auto bg-emerald-950/50 border border-emerald-500/40 text-emerald-300 px-4 py-3 rounded-xl text-sm font-semibold">
          {feedback}
        </div>
      )}

      {!isAuthorized ? (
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




