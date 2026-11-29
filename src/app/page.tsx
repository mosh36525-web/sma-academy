"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Chip, Panel } from "@/components/hud";

const ENTRIES = [
  { href: "/coach", title: "لوحة المدرب", text: "متابعة جاهزية اللاعبين في الاستدعاءات وإرسال التنبيهات الفورية." },
  { href: "/player", title: "بطاقة اللاعب", text: "عرض بطاقة العضوية وتأكيد الحضور أو الاعتذار بسهولة." },
  { href: "/admin", title: "مركز الإدارة", text: "إدارة قائمة اللاعبين والحصص التجريبية وحالة المنظومة." },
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
    <div className="grid gap-10 py-2">
      <div className="grid items-center gap-8 lg:grid-cols-[1.25fr_0.95fr]">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Chip tone="ok" live>أكاديمية رياضية</Chip>
            <Chip tone="wait">المدينة المنورة • حي الروابي</Chip>
          </div>

          <h1 className="hero-title font-bold">
            <span className="hud-num block text-emerald-400" dir="ltr">Almadinah Academy</span>
            <span className="mt-1 block text-2xl font-semibold text-slate-100 sm:text-3xl">
              منصة الاستدعاءات والجاهزية الرياضية
            </span>
          </h1>

          <p className="hud-dim max-w-xl text-base leading-relaxed">
            تنظيم الحصص التدريبية واستدعاءات اللاعبين وتأكيد الحضور في مكان واحد منظم وسريع لفرق الأكاديمية في المدينة المنورة.
          </p>

          <div className="flex flex-wrap gap-3 pt-1">
            <Link href="/coach" className="hud-btn" data-solid="">دخول لوحة المدرب</Link>
            <Link href="/player" className="hud-btn">بطاقة اللاعب</Link>
          </div>
        </div>

        <Panel title="دخول سريع للاعب" aside={<Chip tone="ok">البطاقة الرقمية</Chip>}>
          <form onSubmit={go} className="grid gap-3.5">
            <p className="hud-dim text-sm">أدخل كود اللاعب الخاص بك لفتح بطاقتك والرد على الاستدعاءات الحالية.</p>
            <input
              className="hud-input hud-num text-center text-lg font-semibold tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="مثال: PL-104"
              aria-label="كود اللاعب"
              autoComplete="off"
            />
            <button type="submit" className="hud-btn" data-solid="">افتح بطاقتي</button>
          </form>
        </Panel>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {ENTRIES.map((e) => (
          <Link key={e.href} href={e.href} className="hud-panel hud-link">
            <div className="text-base font-bold text-slate-100">{e.title}</div>
            <p className="hud-dim mt-1.5 text-sm leading-relaxed">{e.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}