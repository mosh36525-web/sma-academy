"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Chip, Panel } from "@/components/hud";

const CARDS = [
  {
    href: "/coach",
    badge: "المدرب",
    title: "لوحة المدرب",
    text: "متابعة نسب الجاهزية في الاستدعاءات النشطة وإرسال التنبيهات الفورية.",
  },
  {
    href: "/player",
    badge: "اللاعب",
    title: "بطاقة اللاعب",
    text: "عرض بطاقة اللاعب وتأكيد الحضور أو الاعتذار عن التمرين والمباريات.",
  },
  {
    href: "/admin",
    badge: "الإدارة",
    title: "مركز الإدارة",
    text: "إدارة قائمة اللاعبين والحصص التجريبية ومراقبة حالة المنظومة.",
  },
];

export default function Home() {
  const router = useRouter();
  const [code, setCode] = useState("");

  function go(e: FormEvent) {
    e.preventDefault();
    const c = code.trim();
    router.push(c ? `/player?code=${encodeURIComponent(c)}` : "/player");
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 py-3">
      <section className="hud-panel">
        <div className="grid items-center gap-6 lg:grid-cols-[1.35fr_0.95fr]">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="ok" live>المدينة المنورة • حي الروابي</Chip>
              <Chip tone="wait">منصة الأكاديمية</Chip>
            </div>

            <h1 className="text-3xl font-bold leading-tight text-slate-50 sm:text-4xl">
              <span className="block text-emerald-400">Almadinah Academy</span>
              <span className="mt-1 block text-lg font-medium text-slate-300 sm:text-xl">
                نظام متابعة الاستدعاءات وجاهزية اللاعبين
              </span>
            </h1>

            <p className="hud-dim max-w-xl text-sm leading-relaxed">
              واجهة موحدة وسهلة للمدربين واللاعبين والإدارة لتنظيم الحضور والرسائل والتنبيهات اليومية في الأكاديمية.
            </p>

            <div className="flex flex-wrap gap-2.5 pt-1">
              <Link href="/coach" className="hud-btn" data-solid="">
                لوحة المدرب
              </Link>
              <Link href="/admin" className="hud-btn">
                مركز الإدارة
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-700/70 bg-slate-950/50 p-4">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-sm font-bold text-slate-100">دخول سريع بكود اللاعب</span>
              <Chip tone="ok">البطاقة</Chip>
            </div>
            <form onSubmit={go} className="space-y-3">
              <input
                className="hud-input hud-num text-center text-base tracking-widest"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="مثال: PL-104"
                aria-label="كود اللاعب"
                autoComplete="off"
              />
              <button type="submit" className="hud-btn w-full" data-solid="">
                افتح بطاقتي
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="grid gap-4 sm:grid-cols-3">
        {CARDS.map((card) => (
          <Link key={card.href} href={card.href} className="hud-panel hud-link">
            <div className="mb-3 flex items-center justify-between">
              <span className="text-base font-bold text-slate-100">{card.title}</span>
              <Chip tone="sig">{card.badge}</Chip>
            </div>
            <p className="hud-dim text-sm leading-relaxed">{card.text}</p>
          </Link>
        ))}
      </section>
    </div>
  );
}