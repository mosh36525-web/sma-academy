"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Shield, Trophy, UserCheck } from "lucide-react";
import { AcademyEmblem, Chip, Panel } from "@/components/hud";

const MODULES = [
  {
    href: "/coach",
    title: "لوحة المدرب",
    desc: "متابعة جاهزية اللاعبين في الاستدعاءات النشطة وإرسال التنبيهات الفورية.",
    tag: "COACH HUB",
    icon: Trophy,
  },
  {
    href: "/player",
    title: "بطاقة اللاعب",
    desc: "عرض بطاقة العضوية وتأكيد الحضور أو الاعتذار عن التمرين والمباريات.",
    tag: "PLAYER PASS",
    icon: UserCheck,
  },
  {
    href: "/admin",
    title: "مركز الإدارة",
    desc: "إدارة اللاعبين والحصص التجريبية ومراقبة حالة المنظومة.",
    tag: "CONTROL CENTER",
    icon: Shield,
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
    <div className="space-y-8 py-2">
      <section className="hud-panel border-red-500/25 p-6 sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-[1.35fr_0.95fr]">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <Chip tone="sig" live>المدينة المنورة • حي الروابي</Chip>
              <Chip tone="ok">ACADEMY MANAGEMENT</Chip>
            </div>

            <div className="flex items-center gap-4">
              <AcademyEmblem size="lg" />
              <div>
                <h1 className="hud-num text-3xl font-bold tracking-tight text-white sm:text-5xl" dir="ltr">
                  ALMADINAH
                </h1>
                <div className="hud-num text-sm font-semibold tracking-widest text-red-400 sm:text-base" dir="ltr">
                  SPORTS ACADEMY
                </div>
              </div>
            </div>

            <p className="hud-dim max-w-xl text-base leading-relaxed">
              منصة إدارة الاستدعاءات والجاهزية الرياضية لأكاديمية المدينة المنورة — متابعة فورية لحضور اللاعبين، تنبيهات سريعة، وتنظيم متكامل للفرق.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <Link href="/coach" className="hud-btn" data-solid="">
                <Trophy className="h-4 w-4" />
                <span>لوحة المدرب</span>
              </Link>
              <Link href="/admin" className="hud-btn">
                <Shield className="h-4 w-4" />
                <span>مركز الإدارة</span>
              </Link>
            </div>
          </div>

          <Panel title="دخول اللاعب بكود العضوية" aside={<Chip tone="sig">PLAYER CARD</Chip>} className="border-red-500/30 bg-black/50">
            <form onSubmit={go} className="space-y-3.5">
              <p className="hud-dim text-sm">
                أدخل كود اللاعب الخاص بك لفتح بطاقتك والرد الفوري على الاستدعاءات.
              </p>
              <input
                className="hud-input hud-num text-center text-lg font-bold tracking-widest"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="PL-104"
                aria-label="كود اللاعب"
                autoComplete="off"
              />
              <button type="submit" className="hud-btn w-full" data-solid="">
                <span>افتح بطاقتي</span>
                <ArrowLeft className="h-4 w-4" />
              </button>
            </form>
          </Panel>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {MODULES.map((m) => {
          const Icon = m.icon;
          return (
            <Link key={m.href} href={m.href} className="hud-panel hud-link">
              <div className="mb-3 flex items-center justify-between gap-2">
                <span className="grid h-10 w-10 place-items-center rounded-xl border border-red-500/35 bg-red-600/15 text-red-400">
                  <Icon className="h-5 w-5" />
                </span>
                <span className="hud-num text-xs font-semibold text-zinc-400" dir="ltr">
                  {m.tag}
                </span>
              </div>
              <div className="text-lg font-bold text-white">{m.title}</div>
              <p className="hud-dim mt-1.5 text-sm leading-relaxed">{m.desc}</p>
            </Link>
          );
        })}
      </section>
    </div>
  );
}