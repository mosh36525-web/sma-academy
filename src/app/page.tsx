"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Bell,
  Calendar,
  ClipboardList,
  Images,
  KeyRound,
  MapPin,
  Megaphone,
  RefreshCw,
  Shield,
  Trophy,
  UserCheck,
} from "lucide-react";
import { loadCallups, type Callup } from "@/lib/api";
import { AcademyEmblem, Chip, PageHead, Panel, Stat, useLive } from "@/components/hud";

interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  tag: string;
  date?: string;
}

const DEFAULT_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: "ann-1",
    title: "انتظام التمارين اليومية — حي الروابي",
    body: "يرجى من جميع اللاعبين الحضور بالزي الرياضي الكامل قبل موعد التمرين بـ 15 دقيقة والالتزام بتعليمات الجهاز الفني.",
    tag: "تنبيه عام",
    date: "المدينة المنورة",
  },
  {
    id: "ann-2",
    title: "تأكيد جاهزية الاستدعاءات والبطاقات",
    body: "يمكن لكل لاعب إدخال كوده في بطاقة اللاعب لتأكيد الحضور أو الاعتذار ومتابعة العداد التنازلي للمباراة القادمة.",
    tag: "الاستدعاءات",
    date: "متابعة فورية",
  },
  {
    id: "ann-3",
    title: "الاختبارات والمعرض والانضمام للأكاديمية",
    body: "تستقبل الأكاديمية المواهب الجديدة وفق مواعيد الاختبارات المعلنة، كما يتم توثيق أبرز اللقطات والأنشطة الرياضية أولاً بأول.",
    tag: "الأكاديمية",
    date: "مفتوح",
  },
];

async function loadHomeFeed() {
  const [callupsRes, trialsRes, galleryRes] = await Promise.allSettled([
    loadCallups(),
    fetch("/api/trials", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    fetch("/api/gallery", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const callups: Callup[] = callupsRes.status === "fulfilled" ? callupsRes.value.filter((c) => !c.closed) : [];

  const trialsRaw = trialsRes.status === "fulfilled" ? trialsRes.value : null;
  const trialsList: any[] = Array.isArray(trialsRaw)
    ? trialsRaw
    : Array.isArray(trialsRaw?.trials)
      ? trialsRaw.trials
      : Array.isArray(trialsRaw?.data)
        ? trialsRaw.data
        : [];

  const galleryRaw = galleryRes.status === "fulfilled" ? galleryRes.value : null;
  const galleryList: any[] = Array.isArray(galleryRaw)
    ? galleryRaw
    : Array.isArray(galleryRaw?.gallery)
      ? galleryRaw.gallery
      : Array.isArray(galleryRaw?.images)
        ? galleryRaw.images
        : Array.isArray(galleryRaw?.data)
          ? galleryRaw.data
          : [];

  const announcements: AnnouncementItem[] = [];

  for (const c of callups) {
    announcements.push({
      id: `callup-${c.id}`,
      title: `استدعاء نشط: ${c.title}`,
      body: c.message || "يرجى الدخول إلى بطاقة اللاعب وتأكيد الحضور أو الاعتذار.",
      tag: "استدعاء مباراة",
      date: [c.when, c.location].filter(Boolean).join(" • ") || undefined,
    });
  }

  for (let i = 0; i < Math.min(trialsList.length, 3); i++) {
    const t = trialsList[i];
    const title = String(t?.title ?? t?.name ?? t?.subject ?? "اختبار أكاديمية").trim();
    const body = String(t?.description ?? t?.notes ?? t?.message ?? "تفاصيل الاختبار متاحة لدى إدارة الأكاديمية.").trim();
    const date = String(t?.date ?? t?.when ?? t?.location ?? "").trim() || undefined;
    announcements.push({
      id: `trial-${t?.id ?? i}`,
      title: `اختبار: ${title}`,
      body,
      tag: "اختبارات",
      date,
    });
  }

  for (const item of DEFAULT_ANNOUNCEMENTS) {
    announcements.push(item);
  }

  return {
    announcements,
    activeCallupsCount: callups.length,
    trialsCount: trialsList.length,
    galleryCount: galleryList.length,
  };
}

const INITIAL_FEED = {
  announcements: DEFAULT_ANNOUNCEMENTS,
  activeCallupsCount: 0,
  trialsCount: 0,
  galleryCount: 0,
};

export default function HomePage() {
  const router = useRouter();
  const [playerCode, setPlayerCode] = useState("");
  const feed = useLive(loadHomeFeed, INITIAL_FEED, 15000);

  function handlePlayerPass(e: FormEvent) {
    e.preventDefault();
    const cleaned = playerCode.trim().toUpperCase();
    if (!cleaned) {
      router.push("/player");
      return;
    }
    try {
      window.localStorage.setItem("sma_player_code_v1", cleaned);
    } catch {
      // ignore
    }
    router.push(`/player?code=${encodeURIComponent(cleaned)}`);
  }

  return (
    <>
      <PageHead
        title="أكاديمية المدينة المنورة"
        sub="المدينة المنورة • حي الروابي — متابعة الاستدعاءات، إعلانات الأكاديمية، بطاقات اللاعبين، ولوحات المدرب والإدارة."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/access" className="hud-btn" data-tone="sig">
              <KeyRound className="h-4 w-4" />
              <span>بوابة الدخول</span>
            </Link>
            <button type="button" className="hud-btn" onClick={feed.reload}>
              <RefreshCw className="h-4 w-4" />
              <span>تحديث</span>
            </button>
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.95fr]">
        <Panel className="border-red-500/35">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3.5">
              <AcademyEmblem size="lg" />
              <div>
                <div className="hud-num text-xl font-bold tracking-wider text-white" dir="ltr">
                  ALMADINAH SPORTS ACADEMY
                </div>
                <div className="hud-dim text-xs">المدينة المنورة • حي الروابي — منظومة المتابعة والتنظيم</div>
              </div>
            </div>
            <Chip tone="sig" live>
              LIVE HUB
            </Chip>
          </div>

          <p className="hud-dim mb-5 text-sm leading-relaxed">
            منصة إدارة الاستدعاءات والجاهزية الرياضية لأكاديمية المدينة المنورة — إعلانات رسمية، متابعة فورية لحضور اللاعبين، تنبيهات سريعة، وتنظيم متكامل للفرق.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <Link href="/coach" className="hud-btn" data-solid="">
              <Trophy className="h-4 w-4" />
              <span>لوحة المدرب</span>
            </Link>
            <Link href="/player" className="hud-btn">
              <UserCheck className="h-4 w-4" />
              <span>بطاقة اللاعب</span>
            </Link>
            <Link href="/admin" className="hud-btn">
              <Shield className="h-4 w-4" />
              <span>مركز الإدارة</span>
            </Link>
          </div>
        </Panel>

        <Panel
          title="دخول اللاعب بكود العضوية"
          aside={<Chip tone="sig">PLAYER CARD</Chip>}
          className="border-red-500/30"
        >
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            أدخل كود اللاعب الخاص بك لفتح بطاقتك والرد الفوري على الاستدعاءات ومتابعة العداد التنازلي للمباراة.
          </p>
          <form onSubmit={handlePlayerPass} className="grid gap-3.5">
            <input
              className="hud-input hud-num text-lg font-bold tracking-widest uppercase"
              value={playerCode}
              onChange={(e) => setPlayerCode(e.target.value)}
              placeholder="مثال: PL-104 أو SMA-104"
              aria-label="كود اللاعب"
              autoComplete="off"
            />
            <button type="submit" className="hud-btn w-full justify-center" data-solid="">
              <span>افتح بطاقتي</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </form>
        </Panel>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Stat label="الاستدعاءات النشطة" value={feed.data.activeCallupsCount} tone="ok" />
        <Stat label="الاختبارات" value={feed.data.trialsCount} tone="wait" />
        <Stat label="عناصر المعرض" value={feed.data.galleryCount} tone="sig" />
        <Stat label="الإعلانات المنشورة" value={feed.data.announcements.length} />
      </div>

      <div className="mt-7">
        <Panel
          title="إعلانات الأكاديمية والتنبيهات"
          aside={
            <Chip tone="sig" live>
              <Megaphone className="h-3.5 w-3.5" />
              <span>إعلانات رسمية</span>
            </Chip>
          }
        >
          <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
            {feed.data.announcements.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/45 p-4"
              >
                <div>
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                    <Chip tone={item.tag.includes("استدعاء") ? "ok" : "sig"}>
                      <Bell className="h-3 w-3" />
                      <span>{item.tag}</span>
                    </Chip>
                    {item.date && (
                      <span className="hud-dim flex items-center gap-1 text-xs">
                        <Calendar className="h-3 w-3" />
                        <span className="hud-num">{item.date}</span>
                      </span>
                    )}
                  </div>
                  <h3 className="mb-1.5 text-base font-bold text-white">{item.title}</h3>
                  <p className="hud-dim text-sm leading-relaxed">{item.body}</p>
                </div>
                <div className="hud-dim mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2.5 text-xs">
                  <MapPin className="h-3.5 w-3.5 text-red-400" />
                  <span>أكاديمية المدينة المنورة • حي الروابي</span>
                </div>
              </div>
            ))}
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Panel title="لوحة المدرب" aside={<Chip tone="sig">COACH HUB</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            متابعة جاهزية اللاعبين في الاستدعاءات النشطة، إرسال التنبيهات الفورية، وإنهاء الماتشات بعد انتهائها.
          </p>
          <Link href="/coach" className="hud-btn w-full justify-center">
            <Trophy className="h-4 w-4" />
            <span>الدخول للوحة المدرب</span>
          </Link>
        </Panel>

        <Panel title="بطاقة اللاعب" aside={<Chip tone="ok">PLAYER PASS</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            عرض بطاقة العضوية، تأكيد الحضور أو الاعتذار عن التمرين والمباريات، ومتابعة عداد المباراة.
          </p>
          <Link href="/player" className="hud-btn w-full justify-center">
            <UserCheck className="h-4 w-4" />
            <span>فتح بوابة اللاعب</span>
          </Link>
        </Panel>

        <Panel title="مركز الإدارة والاختبارات" aside={<Chip tone="wait">CONTROL CENTER</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            متابعة إحصاءات اللاعبين والاختبارات والمعرض وحالة الواجهات والتنبيهات من لوحة الإدارة.
          </p>
          <div className="flex gap-2">
            <Link href="/admin" className="hud-btn flex-1 justify-center">
              <Shield className="h-4 w-4" />
              <span>الإدارة</span>
            </Link>
            <Link href="/access" className="hud-btn flex-1 justify-center">
              <ClipboardList className="h-4 w-4" />
              <span>الدخول</span>
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
}