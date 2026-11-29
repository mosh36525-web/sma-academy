"use client";

import { Suspense, useState, type FormEvent } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Calendar, CheckCircle2, MapPin, XCircle } from "lucide-react";
import { loadCallups, loadPlayers, respondToCallup, type Callup, type Player, type RStatus } from "@/lib/api";
import { AcademyEmblem, Chip, CopyButton, PageHead, Panel, StatusChip, useLive } from "@/components/hud";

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
    ? callups.data.filter(
        (c) => !c.closed && (c.responses.length === 0 || c.responses.some((r) => r.code.toLowerCase() === code))
      )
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
        if (prev) n[c.id] = prev;
        else delete n[c.id];
        return n;
      });
      setMsg("تعذر حفظ ردك. حاول مرة أخرى.");
    }
  }

  return (
    <>
      <PageHead title="بطاقة اللاعب" sub="أدخل كودك لعرض بطاقة العضوية وتأكيد الحضور أو الاعتذار." />

      <Panel className="mb-6">
        <form onSubmit={submit} className="flex flex-col gap-3 sm:flex-row">
          <input
            className="hud-input hud-num text-lg font-bold tracking-widest"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="أدخل كود اللاعب (مثال: PL-104)"
            aria-label="كود اللاعب"
            autoComplete="off"
          />
          <button type="submit" className="hud-btn shrink-0" data-solid="">
            عرض البطاقة
          </button>
        </form>
      </Panel>

      {code && !player && (
        <Panel>
          <p role="status" className={players.loading ? "hud-dim text-sm" : "text-sm font-semibold text-red-400"}>
            {players.loading ? "جارٍ البحث عن اللاعب..." : "الكود غير موجود. تحقق من الكود أو راجع المدرب."}
          </p>
        </Panel>
      )}

      {player && (
        <div className="mx-auto grid max-w-2xl gap-5">
          <Panel className="border-red-500/35">
            <div className="pass-head">
              <span className="hud-num font-bold tracking-wider text-white" dir="ltr">
                ALMADINAH ACADEMY
              </span>
              <Chip tone="sig">OFFICIAL PLAYER PASS</Chip>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <AcademyEmblem size="md" />
                <div>
                  <div className="text-2xl font-bold text-white">{player.name}</div>
                  <div className="hud-dim mt-0.5 text-sm">المركز: {player.position}</div>
                </div>
              </div>

              <div className="text-end">
                <div className="hud-dim text-xs">كود اللاعب</div>
                <div className="pass-code hud-num">{player.code}</div>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/10 pt-3.5">
              <CopyButton text={player.code} label="نسخ الكود" small />
              {mine[0] ? <StatusChip status={statusOf(mine[0])} /> : <Chip>لا يوجد استدعاء نشط</Chip>}
            </div>
          </Panel>

          {mine.map((c) => {
            const st = statusOf(c);
            return (
              <Panel key={c.id} title={c.title} aside={<StatusChip status={st} />}>
                <div className="mb-3 flex flex-wrap gap-2 text-xs">
                  {c.when && (
                    <Chip tone="sig">
                      <Calendar className="h-3.5 w-3.5" />
                      <span className="hud-num">{c.when}</span>
                    </Chip>
                  )}
                  {c.location && (
                    <Chip>
                      <MapPin className="h-3.5 w-3.5" />
                      <span>{c.location}</span>
                    </Chip>
                  )}
                </div>

                {c.message && <p className="hud-dim mb-4 text-sm leading-relaxed">{c.message}</p>}

                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    className="hud-btn"
                    data-tone="ok"
                    data-solid={st === "confirmed" ? "" : undefined}
                    onClick={() => answer(c, "confirmed", player.code)}
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    <span>تأكيد الحضور</span>
                  </button>
                  <button
                    type="button"
                    className="hud-btn"
                    data-tone="bad"
                    data-solid={st === "declined" ? "" : undefined}
                    onClick={() => answer(c, "declined", player.code)}
                  >
                    <XCircle className="h-4 w-4" />
                    <span>اعتذار</span>
                  </button>
                </div>
              </Panel>
            );
          })}

          {msg && (
            <p role="alert" className="text-sm font-medium text-red-400">
              {msg}
            </p>
          )}
        </div>
      )}
    </>
  );
}

export default function PlayerPage() {
  return (
    <Suspense fallback={<p className="hud-dim text-sm">جارٍ التحميل...</p>}>
      <PlayerView />
    </Suspense>
  );
}