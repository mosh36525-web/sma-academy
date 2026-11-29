"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Clock, MapPin, Trophy, CheckCircle2, XCircle } from "lucide-react";

export type CountdownCallupItem = {
  id: string;
  matchTitle?: string;
  opponent?: string;
  matchDate?: string;
  matchTime?: string;
  venue?: string;
  createdAt?: string;
  expired?: boolean;
  responseStatus?: "CONFIRMED" | "APOLOGIZED" | "PENDING" | string;
};

function parseMatchTimestamp(callup: CountdownCallupItem): number | null {
  const datePart = (callup.matchDate || "").trim();
  const timePart = (callup.matchTime || "").trim();
  if (!datePart && !timePart) return null;

  const combined = timePart ? `${datePart}T${timePart}` : datePart;
  const parsed = Date.parse(combined);
  if (!Number.isNaN(parsed)) return parsed;

  if (datePart) {
    const dateOnly = Date.parse(`${datePart}T18:00:00`);
    if (!Number.isNaN(dateOnly)) return dateOnly;
  }
  return null;
}

function formatRemaining(diffMs: number): {
  label: string;
  isPast: boolean;
} {
  if (diffMs <= 0) {
    return {
      label: "بدأ موعد المباراة أو انتهى",
      isPast: true,
    };
  }
  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const parts: string[] = [];
  if (days > 0) parts.push(`${days}ي`);
  parts.push(`${String(hours).padStart(2, "0")}س`);
  parts.push(`${String(minutes).padStart(2, "0")}د`);
  parts.push(`${String(seconds).padStart(2, "0")}ث`);

  return {
    label: parts.join(" : "),
    isPast: false,
  };
}

export default function MatchCountdownBar({
  callup,
  onRespond,
}: {
  callup: CountdownCallupItem;
  onRespond?: (callupId: string, status: "CONFIRMED" | "APOLOGIZED") => void;
}) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const targetMs = useMemo(() => parseMatchTimestamp(callup), [callup]);
  const startMs = useMemo(() => {
    if (callup.createdAt) {
      const created = Date.parse(callup.createdAt);
      if (!Number.isNaN(created)) return created;
    }
    if (targetMs) return targetMs - 48 * 3600 * 1000;
    return nowMs - 3600 * 1000;
  }, [callup.createdAt, targetMs, nowMs]);

  const remainingMs = targetMs ? targetMs - nowMs : 0;
  const countdown = formatRemaining(remainingMs);

  const remainingPercent = useMemo(() => {
    if (!targetMs || countdown.isPast) return 0;
    const totalWindow = Math.max(targetMs - startMs, 1);
    const ratio = (remainingMs / totalWindow) * 100;
    return Math.max(0, Math.min(100, Math.round(ratio)));
  }, [targetMs, startMs, remainingMs, countdown.isPast]);

  const title = callup.matchTitle || (callup.opponent ? `مباراة ضد ${callup.opponent}` : "استدعاء مباراة");
  const status = callup.responseStatus || "PENDING";

  return (
    <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-l from-slate-900 via-slate-900 to-amber-950/35 p-4 text-white shadow-lg">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-amber-500/20 text-amber-300">
            <Trophy className="h-4 w-4" />
          </span>
          <div>
            <div className="text-sm font-extrabold text-amber-200">{title}</div>
            <div className="mt-0.5 flex flex-wrap items-center gap-3 text-xs text-slate-300">
              {(callup.matchDate || callup.matchTime) && (
                <span className="inline-flex items-center gap-1">
                  <Clock className="h-3.5 w-3.5 text-amber-400" />
                  {callup.matchDate || ""} {callup.matchTime ? `• ${callup.matchTime}` : ""}
                </span>
              )}
              {callup.venue && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5 text-emerald-400" />
                  {callup.venue}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-amber-400/25 bg-black/35 px-3 py-1.5 text-right">
          <div className="text-[11px] text-slate-400">العدّاد التنازلي للمباراة</div>
          <div className="font-mono text-sm font-extrabold text-amber-300" dir="ltr">
            {targetMs ? countdown.label : "موعد المباراة غير محدد"}
          </div>
        </div>
      </div>

      {targetMs && (
        <div className="mt-3">
          <div className="mb-1 flex items-center justify-between text-[11px] text-slate-300">
            <span>الوقت المتبقي على صافرة البداية</span>
            <span className="font-bold text-amber-300">{remainingPercent}% متبقي</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-rose-500 via-amber-400 to-emerald-400 transition-all duration-700"
              style={{ width: `${remainingPercent}%` }}
            />
          </div>
        </div>
      )}

      {onRespond && !callup.expired && (
        <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
          <div className="text-xs text-slate-300">
            حالة ردك:{" "}
            <span className="font-bold text-white">
              {status === "CONFIRMED" ? "مؤكد الحضور" : status === "APOLOGIZED" ? "معتذر" : "بانتظار الرد"}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => onRespond(callup.id, "CONFIRMED")}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-500/20 px-3 py-1.5 text-xs font-extrabold text-emerald-200 ring-1 ring-emerald-400/40 transition hover:bg-emerald-500/30"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              تأكيد الحضور
            </button>
            <button
              type="button"
              onClick={() => onRespond(callup.id, "APOLOGIZED")}
              className="inline-flex items-center gap-1 rounded-xl bg-rose-500/20 px-3 py-1.5 text-xs font-extrabold text-rose-200 ring-1 ring-rose-400/40 transition hover:bg-rose-500/30"
            >
              <XCircle className="h-3.5 w-3.5" />
              اعتذار
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
