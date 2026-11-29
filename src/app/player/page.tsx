"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { loadCallups, loadPlayers, respondToCallup, type Callup, type Player, type RStatus } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, StatusChip, useLive } from "@/components/hud";

function PlayerView() {
  const router = useRouter();
  const sp = useSearchParams();
  const urlCode = (sp.get("code") ?? "").trim();
  const code = urlCode.toLowerCase();
  const [input, setInput] = useState(urlCode);
  const [override, setOverride] = useState<Record<string, RStatus>>({});
  const [msg, setMsg] = useState("");
  const players = useLive(loadPlayers, [] as Player[], 60000);
  const callups = useLive(loadCallups, [] as Callup[], 15000);

  const player = code ? players.data.find((p) => p.code.toLowerCase() === code) : undefined;
  const mine = player
    ? callups.data.filter((c) => !c.closed && (c.responses.length === 0 || c.responses.some((r) => r.code.toLowerCase() === code)))
    : [];
  const statusOf = (c: Callup): RStatus =>
    override[c.id] ?? c.responses.find((r) => r.code.toLowerCase() === code)?.status ?? "pending";

  function submit(e: FormEvent) {
    e.preventDefault();
    const c = input.trim();
    if (c) router.replace(`/player?code=${encodeURIComponent(c)}`);
  }

  async function answer(c: Callup, status: RStatus, pcode: string) {
    const prev = override[c.id];
    setOverride((o) => ({ ...o, [c.id]: status }));
    setMsg("");
    try {
      await respondToCallup(c.id, pcode, status);
      callups.reload();
    } catch {
      setOverride((o) => {
        const n = { ...o };
        if (prev) n[c.id] = prev; else delete n[c.id];
        return n;
      });
      setMsg("تعذر حفظ ردك. حاول مرة أخرى.");
    }
  }

  return (
    <>
      <PageHead title="بطاقة اللاعب" sub="ادخل كودك لعرض بطاقتك وتأكيد الحضور." />
      <Panel className="mb-6">
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
          <input
            className="hud-input hud-num text-lg tracking-widest"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="كود اللاعب"
            aria-label="كود اللاعب"
            autoComplete="off"
          />
          <button type="submit" className="hud-btn shrink-0" data-solid="">عرض البطاقة</button>
        </form>
      </Panel>

      {code && !player && (
        <Panel>
          <p role="status" className={players.loading ? "hud-dim" : ""} style={players.loading ? undefined : { color: "var(--bad)" }}>
            {players.loading ? "جارٍ البحث عن اللاعب" : "الكود غير موجود. راجع الكود أو اطلبه من المدرب."}
          </p>
        </Panel>
      )}

      {player && (
        <div className="mx-auto grid max-w-2xl gap-5">
          <Panel>
            <div className="pass-head">
              <span className="hud-num">ALMADINAH ACADEMY</span>
              <Chip tone="sig">بطاقة لاعب</Chip>
            </div>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-2xl font-bold">{player.name}</div>
                <div className="hud-dim mt-1">المركز: {player.position}</div>
              </div>
              <div className="text-end">
                <div className="hud-dim text-xs">كود اللاعب</div>
                <div className="pass-code hud-num">{player.code}</div>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              <CopyButton text={player.code} label="نسخ الكود" small />
              {mine[0] ? <StatusChip status={statusOf(mine[0])} /> : <Chip>لا يوجد استدعاء حالي</Chip>}
            </div>
          </Panel>

          {mine.map((c) => {
            const st = statusOf(c);
            return (
              <Panel key={c.id} title={c.title}>
                <div className="mb-4 flex flex-wrap gap-2">
                  {c.when && <Chip>{c.when}</Chip>}
                  {c.location && <Chip>{c.location}</Chip>}
                </div>
                {c.message && <p className="hud-dim mb-4 text-sm">{c.message}</p>}
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" className="hud-btn" data-tone="ok" data-solid={st === "confirmed" ? "" : undefined} onClick={() => answer(c, "confirmed", player.code)}>
                    تأكيد الحضور
                  </button>
                  <button type="button" className="hud-btn" data-tone="bad" data-solid={st === "declined" ? "" : undefined} onClick={() => answer(c, "declined", player.code)}>
                    اعتذار
                  </button>
                </div>
              </Panel>
            );
          })}
          {msg && <p role="alert" className="text-sm" style={{ color: "var(--bad)" }}>{msg}</p>}
        </div>
      )}
    </>
  );
}

export default function PlayerPage() {
  return (
    <Suspense fallback={<p className="hud-dim">جارٍ التحميل</p>}>
      <PlayerView />
    </Suspense>
  );
}