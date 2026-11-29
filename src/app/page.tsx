"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Chip, Panel } from "@/components/hud";

const ENTRIES = [
  { href: "/coach", title: "لوحة المدرب", text: "تابع جاهزية الاستدعاءات وأرسل التنبيهات." },
  { href: "/player", title: "بطاقة اللاعب", text: "أدخل كودك وأكّد حضورك أو اعتذر." },
  { href: "/admin", title: "الإدارة", text: "اللاعبون والحصص التجريبية وحالة المنظومة." },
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
    <div className="grid gap-8">
      <div className="grid items-center gap-8 lg:grid-cols-[1.3fr_1fr]">
        <div>
          <Chip tone="sig">24.47° N • 39.61° E</Chip>
          <h1 className="hero-title hud-num mt-4" dir="ltr">Almadinah Academy</h1>
          <p className="hud-dim mt-4 max-w-md text-lg">مركز قيادة الاستدعاءات والجاهزية في المدينة المنورة، حي الروابي.</p>
        </div>
        <Panel title="ادخل بكود اللاعب">
          <form onSubmit={go} className="grid gap-3">
            <input
              className="hud-input hud-num text-center text-xl tracking-widest"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="الكود"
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
            <div className="text-lg font-semibold">{e.title}</div>
            <p className="hud-dim mt-1 text-sm">{e.text}</p>
          </Link>
        ))}
      </div>
    </div>
  );
}