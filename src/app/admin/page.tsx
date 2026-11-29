"use client";

import { useEffect, useState } from "react";
import { loadAdminStats, loadPlayers, playerLink, sendNtfy, SITE_URL, type AdminStats, type Player } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Stat, useLive } from "@/components/hud";

const EMPTY: AdminStats = { counts: { players: null, trials: null, gallery: null, admins: null, activeCallups: null }, health: [] };

export default function AdminPage() {
  const stats = useLive(loadAdminStats, EMPTY, 30000);
  const players = useLive(loadPlayers, [] as Player[], 60000);
  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [perm, setPerm] = useState("—");

  useEffect(() => {
    if (typeof Notification === "undefined") setPerm("غير مدعومة");
    else setPerm(Notification.permission === "granted" ? "مفعّلة" : Notification.permission === "denied" ? "محظورة" : "غير مفعّلة");
  }, []);

  const c = stats.data.counts;
  const v = (n: number | null) => (n === null ? "—" : n);
  const needle = q.trim().toLowerCase();
  const shown = players.data.filter((p) => !needle || p.name.toLowerCase().includes(needle) || p.code.toLowerCase().includes(needle)).slice(0, 50);

  async function testNtfy() {
    if (!window.confirm("سيصل هذا التنبيه التجريبي إلى كل المشتركين. المتابعة؟")) return;
    try {
      await sendNtfy({ title: "Almadinah Academy", message: "تنبيه تجريبي من لوحة الإدارة", click: SITE_URL });
      setNote("تم إرسال التنبيه التجريبي");
    } catch {
      setNote("تعذر إرسال التنبيه التجريبي");
    }
  }

  return (
    <>
      <PageHead title="مركز الإدارة" sub="مؤشرات المنظومة وقائمة اللاعبين." aside={<button type="button" className="hud-btn" onClick={stats.reload}>تحديث الآن</button>} />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Stat label="اللاعبون" value={v(c.players)} tone="sig" />
        <Stat label="الحصص التجريبية" value={v(c.trials)} tone="sig" />
        <Stat label="الاستدعاءات النشطة" value={v(c.activeCallups)} tone="ok" />
        <Stat label="صور المعرض" value={v(c.gallery)} tone="sig" />
        <Stat label="المدراء" value={v(c.admins)} tone="sig" />
        <Stat label="تنبيهات الجهاز" value={<span className="text-xl">{perm}</span>} tone={perm === "مفعّلة" ? "ok" : "wait"} />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1fr_2fr]">
        <Panel title="حالة الواجهات">
          <div className="grid gap-2">
            {stats.data.health.map((h) => (
              <div key={h.path} className="flex items-center justify-between gap-2">
                <span className="hud-num text-sm">{h.path}</span>
                <Chip tone={h.ok ? "ok" : "bad"}>{h.ok ? "يعمل" : "لا يستجيب"}</Chip>
              </div>
            ))}
            {stats.loading && <span className="hud-dim text-sm">جارٍ الفحص</span>}
          </div>
          <button type="button" className="hud-btn mt-4 w-full" data-tone="wait" onClick={testNtfy}>إرسال تنبيه تجريبي</button>
          {note && <p className="hud-dim mt-2 text-sm" role="status">{note}</p>}
        </Panel>

        <Panel title="اللاعبون" aside={<span className="hud-num">{players.data.length}</span>}>
          <input className="hud-input mb-3" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالاسم أو الكود" aria-label="بحث عن لاعب" />
          {players.error && <p className="text-sm" style={{ color: "var(--bad)" }} role="alert">تعذر تحميل اللاعبين: {players.error}</p>}
          <div>
            {shown.map((p) => (
              <div key={p.id} className="hud-row flex-wrap">
                <span className="min-w-[8rem] flex-1 font-semibold">{p.name}</span>
                <span className="hud-dim">{p.position}</span>
                <span className="hud-num">{p.code}</span>
                {p.code && <CopyButton text={playerLink(p.code)} label="نسخ رابط البطاقة" small />}
              </div>
            ))}
            {!players.loading && shown.length === 0 && <p className="hud-dim text-sm">لا توجد نتائج.</p>}
          </div>
        </Panel>
      </div>
    </>
  );
}