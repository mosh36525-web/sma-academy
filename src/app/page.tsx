"use client";

import React, { useState, useEffect } from "react";
import { loadPlayers, loadCoaches } from "@/lib/academyStore";
import {
  MapPin,
  Bell,
  QrCode,
  Star,
  CheckCircle2,
  Shield,
  Images,
} from "lucide-react";
import { HERO_IMAGE, SHOWCASE_GALLERY } from "@/config/media";

export default function HomePage() {
  const [livePlayersCount, setLivePlayersCount] = useState<number>(0);
  const [liveCoachesCount, setLiveCoachesCount] = useState<number>(0);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
  const [installedApp, setInstalledApp] = useState(false);

  useEffect(() => {
    const existing = (window as any).__smaDeferredPrompt;
    if (existing) {
      setDeferredPrompt(existing);
    }
    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      (window as any).__smaDeferredPrompt = e;
      setDeferredPrompt(e);
    };
    const onAppInstalled = () => {
      setInstalledApp(true);
      setDeferredPrompt(null);
      (window as any).__smaDeferredPrompt = null;
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onAppInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onAppInstalled);
    };
  }, []);

  const [installHint, setInstallHint] = useState("");

  const handleInstallClick = async () => {
    const promptEvent = deferredPrompt || (window as any).__smaDeferredPrompt;
    if (promptEvent) {
      try {
        promptEvent.prompt();
        const choice = await promptEvent.userChoice;
        if (choice?.outcome === "accepted") {
          setInstalledApp(true);
        }
      } catch {
        // ignore
      } finally {
        setDeferredPrompt(null);
        (window as any).__smaDeferredPrompt = null;
      }
      return;
    }

    setInstallHint("أندرويد (Chrome): اضغط ⋮ ثم (تثبيت التطبيق / إضافة إلى الشاشة الرئيسية) • آيفون (Safari): اضغط زر المشاركة (مربع بسهم للأعلى) ثم (إضافة إلى الشاشة الرئيسية)");
    setTimeout(() => setInstallHint(""), 5000);
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const [pList, cList] = await Promise.all([loadPlayers(), loadCoaches()]);
        if (!active) return;
        setLivePlayersCount(Array.isArray(pList) ? pList.length : 0);
        setLiveCoachesCount(Array.isArray(cList) ? cList.length : 0);
      } catch {
        // ignore
      }
    })();
    return () => {
      active = false;
    };
  }, []);
  const [trialSubmitted, setTrialSubmitted] = useState(false);
  const [formData, setFormData] = useState({
    playerName: "",
    ageGroup: "8 - 11 سنة",
    parentPhone: "",
  });

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.playerName || !formData.parentPhone) return;
    setTrialSubmitted(true);
  };

  return (
    <div dir="rtl" className="min-h-screen bg-[#0B1120] text-slate-100 font-sans">
      <header className="sticky top-0 z-50 bg-[#0B1120]/90 backdrop-blur-md border-b border-red-950/60">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-3">
            <img
              src="/logo.png"
              alt="شعار Almadinah Academy"
              className="w-12 h-12 object-contain rounded-lg bg-white/5 p-1"
            />
            <div>
              <h1 className="text-base md:text-lg font-extrabold text-white tracking-wide">
                Almadinah Academy
              </h1>
              <p className="text-xs text-amber-400 font-semibold">
                S.M.A • تأسست عام 1434هـ
              </p>
            </div>
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-sm text-slate-300">
            <a href="#features" className="hover:text-amber-400 transition">المنظومة</a>
            <a href="#gallery" className="hover:text-amber-400 transition">صور العرض</a>
            <a href="#trial" className="hover:text-amber-400 transition">حصة تجريبية</a>
            <a href="#location" className="hover:text-amber-400 transition">الموقع</a>
          </nav>

          <div className="flex items-center gap-2">
                        {!installedApp && (
              <button
                type="button"
                onClick={handleInstallClick}
                className="px-3 py-1.5 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-300 text-xs font-extrabold transition"
              >
                تثبيت التطبيق
              </button>
            )}
<a
              href="/player"
              className="px-3 py-2 text-xs md:text-sm rounded-lg border border-slate-700 hover:border-amber-400 transition"
            >
              اللاعبين
            </a>
            <a
              href="/coach"
              className="px-3 py-2 text-xs md:text-sm rounded-lg bg-[#7F1D1D] hover:bg-[#991B1B] text-white font-bold transition"
            >
              المدرب
            </a>
            <a
              href="/admin"
              className="inline-flex items-center gap-1 px-3 py-2 text-xs md:text-sm rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-300 hover:bg-amber-500/25 font-bold transition"
            >
              <Shield className="w-3.5 h-3.5" />
              الإدارة
            </a>
          </div>
        </div>
      </header>
      {installHint && (
        <div className="max-w-5xl mx-auto mt-3 px-4 py-3 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-200 text-xs font-bold flex items-center justify-between gap-3">
          <span>{installHint}</span>
          <button
            type="button"
            onClick={() => setInstallHint("")}
            className="px-2.5 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-100 text-xs"
          >
            إغلاق
          </button>
        </div>
      )}

      <section className="relative overflow-hidden scifi-grid py-16 md:py-24 px-4">
        <img
          src={HERO_IMAGE}
          alt="ملعب Almadinah Academy"
          className="absolute inset-0 w-full h-full object-cover opacity-20"
        />
        <div className="absolute inset-0 bg-gradient-to-b from-[#2A080C]/85 via-[#0F172A]/90 to-[#0B1120]" />

        <div className="relative max-w-5xl mx-auto text-center space-y-6">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs md:text-sm font-bold">
              <MapPin className="w-4 h-4" />
              المدينة المنورة • حي الروابي
            </span>
            <span className="scifi-badge inline-flex items-center px-3.5 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-400/35 text-emerald-300 text-[11px] md:text-xs font-extrabold">
              ALMADINAH TACTICAL GRID • SCI-FI HUD
            </span>
          </div>

          <h2 className="text-3xl md:text-5xl font-black text-white leading-tight">
            نصنع نجوم المستقبل في{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-l from-amber-400 to-red-500">
              Almadinah Academy
            </span>
          </h2>

          <p className="max-w-2xl mx-auto text-slate-300 text-base md:text-lg leading-relaxed">
            تدريب احترافي بإشراف مدربين معتمدين، مع منظومة ذكية لمتابعة مستوى كل لاعب بعد كل تمرين ومباراة، وتقارير شهرية لأبطال الالتزام والحضور.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
            <a
              href="#trial"
              className="px-7 py-3.5 rounded-xl bg-gradient-to-l from-[#881337] to-[#B91C1C] hover:opacity-95 text-white font-extrabold text-base shadow-xl shadow-red-950/60 transition"
            >
              احجز حصة تجريبية مجانية ⚽
            </a>
            <a
              href="/player"
              className="px-7 py-3.5 rounded-xl bg-slate-800/90 hover:bg-slate-800 border border-slate-700 text-amber-400 font-bold text-base transition"
            >
              استعرض بطاقة اللاعب
            </a>
          </div>
        </div>
      </section>

      <section className="max-w-6xl mx-auto px-4 -mt-8 relative z-10">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 bg-slate-900/90 backdrop-blur-md border border-slate-800/90 hover:border-emerald-500/25 rounded-2xl p-6 shadow-2xl shadow-black/40 transition">
          <div className="text-center rounded-xl bg-slate-950/60 border border-slate-800/70 p-3">
            <p className="text-2xl md:text-3xl font-black text-amber-400">1434هـ</p>
            <p className="text-xs md:text-sm text-slate-400 mt-1">تأسيس الأكاديمية</p>
          </div>
          <div className="text-center rounded-xl bg-slate-950/60 border border-slate-800/70 p-3">
            <p className="text-2xl md:text-3xl font-black text-emerald-400">{livePlayersCount}</p>
            <p className="text-xs md:text-sm text-slate-400 mt-1">لاعب وموهبة</p>
          </div>
          <div className="text-center rounded-xl bg-slate-950/60 border border-slate-800/70 p-3">
            <p className="text-2xl md:text-3xl font-black text-white">{liveCoachesCount}</p>
            <p className="text-xs md:text-sm text-slate-400 mt-1">مدرب ومشرف معتمد</p>
          </div>
          <div className="text-center rounded-xl bg-slate-950/60 border border-slate-800/70 p-3">
            <p className="text-2xl md:text-3xl font-black text-emerald-300">10/10</p>
            <p className="text-xs md:text-sm text-slate-400 mt-1">متابعة وتقييم مستمر</p>
          </div>
        </div>
      </section>

      <section id="features" className="max-w-6xl mx-auto px-4 py-16 space-y-10">
        <div className="text-center space-y-2">
          <h3 className="text-2xl md:text-3xl font-extrabold text-white">
            لماذا منظومة Almadinah Academy مختلفة؟
          </h3>
          <p className="text-slate-400 text-sm md:text-base">
            نربط بين التدريب الميداني والتقنية الحديثة لمتابعة تطور كل لاعب بدقة
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="bg-[#111827] border border-slate-800 hover:border-red-800/70 rounded-2xl p-6 space-y-3 transition">
            <div className="w-12 h-12 rounded-xl bg-red-950/70 text-amber-400 flex items-center justify-center">
              <Star className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">تقييم بعد كل تمرين ومباراة</h4>
            <p className="text-sm text-slate-400 leading-relaxed">
              تقييم رقمي من 10 لكل لاعب في التمارين وتقييم منفصل للمباريات، مع استخراج نجوم الالتزام والحضور تلقائياً نهاية كل شهر.
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800 hover:border-red-800/70 rounded-2xl p-6 space-y-3 transition">
            <div className="w-12 h-12 rounded-xl bg-red-950/70 text-emerald-400 flex items-center justify-center">
              <Bell className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">استدعاء فوري للمباريات</h4>
            <p className="text-sm text-slate-400 leading-relaxed">
              إشعارات مباشرة تصل لهاتف اللاعب بضغطة زر من المدرب مع إمكانية تأكيد الحضور أو الاعتذار فوراً.
            </p>
          </div>

          <div className="bg-[#111827] border border-slate-800 hover:border-red-800/70 rounded-2xl p-6 space-y-3 transition">
            <div className="w-12 h-12 rounded-xl bg-red-950/70 text-sky-400 flex items-center justify-center">
              <QrCode className="w-6 h-6" />
            </div>
            <h4 className="text-lg font-bold text-white">بطاقة لاعب ورمز QR ذكي</h4>
            <p className="text-sm text-slate-400 leading-relaxed">
              بطاقة رقمية لكل لاعب تعرض مستواه ومهاراته وشارات الإنجاز، مع رمز QR لتسجيل الحضور السريع ومتابعة الاشتراك.
            </p>
          </div>
        </div>
      </section>

      <section id="gallery" className="max-w-6xl mx-auto px-4 pb-16 space-y-8">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <div>
            <h3 className="text-2xl font-extrabold text-white flex items-center gap-2">
              <Images className="w-6 h-6 text-amber-400" />
              صور العرض وأجواء الأكاديمية
            </h3>
            <p className="text-sm text-slate-400 mt-1">
              لقطات من التمارين والمباريات والأنشطة الرياضية
            </p>
          </div>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          {SHOWCASE_GALLERY.map((item) => (
            <div
              key={item.id}
              className="bg-[#111827] border border-slate-800 rounded-2xl overflow-hidden shadow-xl group"
            >
              <div className="relative h-52 overflow-hidden bg-slate-900">
                <img
                  src={item.imageUrl}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition duration-300"
                />
                <span className="absolute top-3 right-3 px-3 py-1 rounded-full text-xs font-bold bg-[#0B1120]/85 text-amber-400 border border-amber-500/30">
                  {item.tag}
                </span>
              </div>
              <div className="p-5 space-y-2">
                <h4 className="text-base font-bold text-white">{item.title}</h4>
                <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                  {item.caption}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="trial" className="max-w-3xl mx-auto px-4 pb-16">
        <div className="bg-gradient-to-br from-[#2A080C] to-[#111827] border border-red-900/50 rounded-3xl p-6 md:p-10 shadow-2xl">
          <div className="text-center space-y-2 mb-6">
            <h3 className="text-2xl font-extrabold text-white">
              احجز حصة تدريبية تجريبية مجاناً
            </h3>
            <p className="text-sm text-slate-300">
              سجل بيانات اللاعب وسيتواصل معك فريق الأكاديمية لتحديد موعد التمرين في حي الروابي
            </p>
          </div>

          {trialSubmitted ? (
            <div className="bg-emerald-950/50 border border-emerald-500/40 rounded-2xl p-6 text-center space-y-2">
              <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
              <h4 className="text-lg font-bold text-white">تم استلام طلبك بنجاح!</h4>
              <p className="text-sm text-slate-300">
                شكراً لتسجيل ({formData.playerName}). سنتواصل معكم قريباً عبر الرقم {formData.parentPhone}.
              </p>
              <button
                onClick={() => setTrialSubmitted(false)}
                className="mt-3 text-xs text-amber-400 underline"
              >
                تسجيل لاعب آخر
              </button>
            </div>
          ) : (
            <form onSubmit={handleTrialSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">اسم اللاعب بالكامل</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: أحمد محمد"
                  value={formData.playerName}
                  onChange={(e) => setFormData({ ...formData, playerName: e.target.value })}
                  className="w-full px-4 py-3 rounded-xl bg-[#0B1120] border border-slate-700 text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="grid md:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">الفئة العمرية</label>
                  <select
                    value={formData.ageGroup}
                    onChange={(e) => setFormData({ ...formData, ageGroup: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B1120] border border-slate-700 text-white focus:outline-none focus:border-amber-400"
                  >
                    <option>6 - 8 سنوات (براعم)</option>
                    <option>8 - 11 سنة</option>
                    <option>12 - 15 سنة (ناشئين)</option>
                    <option>16 - 18 سنة (شباب)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">رقم جوال ولي الأمر (واتساب)</label>
                  <input
                    type="tel"
                    required
                    placeholder="05XXXXXXXX"
                    value={formData.parentPhone}
                    onChange={(e) => setFormData({ ...formData, parentPhone: e.target.value })}
                    className="w-full px-4 py-3 rounded-xl bg-[#0B1120] border border-slate-700 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-3.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-base transition shadow-lg"
              >
                تأكيد حجز الحصة التجريبية
              </button>
            </form>
          )}
        </div>
      </section>

      <footer id="location" className="border-t border-slate-800 bg-[#070B14] py-8 px-4 text-center text-sm text-slate-400">
        <div className="max-w-5xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <p>© 2026 Almadinah Academy - حي الروابي، المدينة المنورة</p>
          <a
            href="https://maps.google.com/?q=أكاديمية+المدينه+حي+الروابي+المدينة+المنورة"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-amber-400 hover:underline"
          >
            <MapPin className="w-4 h-4" />
            افتح الموقع على خرائط Google
          </a>
        </div>
      </footer>
    </div>
  );
}








