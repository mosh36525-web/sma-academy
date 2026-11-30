"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  Maximize2,
  Radio,
  RefreshCw,
  Tv,
  VideoOff,
} from "lucide-react";
import { Chip, Panel } from "@/components/hud";

export interface LiveMatchData {
  active: boolean;
  title: string;
  teams: string;
  score: string;
  statusLabel: string;
  streamUrl: string;
  notes: string;
  updatedAt?: string;
}

const EMPTY_LIVE: LiveMatchData = {
  active: false,
  title: "",
  teams: "",
  score: "0 - 0",
  statusLabel: "مباشر",
  streamUrl: "",
  notes: "",
};

function toEmbedUrl(rawUrl: string): string {
  const url = rawUrl.trim();
  if (!url) return "";
  try {
    const u = new URL(url);
    if (u.hostname.includes("youtu.be")) {
      const id = u.pathname.replace("/", "").trim();
      return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : url;
    }
    if (u.hostname.includes("youtube.com")) {
      if (u.pathname.startsWith("/embed/")) return url;
      if (u.pathname.startsWith("/live/")) {
        const id = u.pathname.replace("/live/", "").split("/")[0];
        return id ? `https://www.youtube.com/embed/${id}?autoplay=1&rel=0` : url;
      }
      const v = u.searchParams.get("v");
      if (v) return `https://www.youtube.com/embed/${v}?autoplay=1&rel=0`;
    }
  } catch {}
  return url;
}

function isDirectVideoFile(url: string): boolean {
  return /\.(mp4|webm|ogg|m3u8)(\?.*)?$/i.test(url.trim());
}

export function LiveMatchHub({ compact = false }: { compact?: boolean }) {
  const [live, setLive] = useState<LiveMatchData>(EMPTY_LIVE);
  const [loading, setLoading] = useState(true);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [copied, setCopied] = useState(false);
  const playerBoxRef = useRef<HTMLDivElement | null>(null);

  const fetchLive = useCallback(async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);
    try {
      const res = await fetch("/api/live", { cache: "no-store", signal: controller.signal });
      if (!res.ok) return;
      const json = await res.json().catch(() => null);
      const raw = json?.live ?? json?.data ?? json;
      if (raw && typeof raw === "object") {
        setLive({
          active: Boolean(raw.active),
          title: String(raw.title ?? "").trim(),
          teams: String(raw.teams ?? "").trim(),
          score: String(raw.score ?? "0 - 0").trim() || "0 - 0",
          statusLabel: String(raw.statusLabel ?? raw.minute ?? "مباشر").trim() || "مباشر",
          streamUrl: String(raw.streamUrl ?? raw.url ?? "").trim(),
          notes: String(raw.notes ?? "").trim(),
          updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
        });
      }
    } catch {}
    finally {
      clearTimeout(timer);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLive();
    const id = setInterval(fetchLive, 8000);
    return () => clearInterval(id);
  }, [fetchLive]);

  const embedUrl = useMemo(() => toEmbedUrl(live.streamUrl), [live.streamUrl]);
  const directVideo = useMemo(() => isDirectVideoFile(live.streamUrl), [live.streamUrl]);

  const handleFullscreen = async () => {
    try {
      const el = playerBoxRef.current;
      if (!el) return;
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (el.requestFullscreen) {
        await el.requestFullscreen();
      }
    } catch {}
  };

  const handleCopyShare = async () => {
    try {
      const target = live.streamUrl || (typeof window !== "undefined" ? window.location.href : "");
      if (!target) return;
      await navigator.clipboard.writeText(target);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {}
  };

  if (!live.active) {
    if (compact || loading) return null;
    return null;
  }

  return (
    <Panel className="mb-5 border-red-500/45 bg-gradient-to-br from-red-950/35 via-zinc-950/90 to-black">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3.5">
        <div className="flex flex-wrap items-center gap-2.5">
          <Chip tone="bad" live>
            <Radio className="h-3.5 w-3.5" />
            <span>بث مباشر • {live.statusLabel || "مباشر"}</span>
          </Chip>
          <h2 className="text-base font-bold text-white sm:text-lg">
            {live.title || "مباراة الأكاديمية المباشرة"}
          </h2>
          {live.teams && (
            <span className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-0.5 text-xs font-semibold text-zinc-200">
              {live.teams}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hud-num rounded-xl border border-red-500/40 bg-red-600/15 px-3 py-1 text-sm font-bold text-red-200">
            النتيجة: {live.score || "0 - 0"}
          </div>

          <button
            type="button"
            className="hud-btn h-8 px-2.5 text-xs"
            onClick={() => {
              setReloadNonce((n) => n + 1);
              fetchLive();
            }}
            title="إعادة تحميل البث وتحديث النتيجة"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>تحديث البث</span>
          </button>

          <button
            type="button"
            className="hud-btn h-8 px-2.5 text-xs"
            onClick={handleFullscreen}
            title="ملء الشاشة"
          >
            <Maximize2 className="h-3.5 w-3.5" />
            <span>ملء الشاشة</span>
          </button>

          <button
            type="button"
            className="hud-btn h-8 px-2.5 text-xs"
            onClick={handleCopyShare}
            title="نسخ رابط البث"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copied ? "تم النسخ" : "نسخ الرابط"}</span>
          </button>

          {live.streamUrl && (
            <a
              href={live.streamUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="hud-btn h-8 px-2.5 text-xs"
              title="فتح في نافذة جديدة"
            >
              <ExternalLink className="h-3.5 w-3.5" />
              <span>فتح خارجي</span>
            </a>
          )}
        </div>
      </div>

      {live.notes && (
        <p className="mt-3 rounded-xl border border-white/10 bg-white/[0.03] px-3.5 py-2 text-xs text-zinc-300">
          {live.notes}
        </p>
      )}

      <div
        ref={playerBoxRef}
        className="mt-3.5 overflow-hidden rounded-2xl border border-white/10 bg-black"
      >
        {live.streamUrl ? (
          directVideo ? (
            <video
              key={`${live.streamUrl}-${reloadNonce}`}
              src={live.streamUrl}
              controls
              autoPlay
              playsInline
              className="aspect-video max-h-[480px] w-full bg-black object-contain"
            />
          ) : (
            <iframe
              key={`${embedUrl}-${reloadNonce}`}
              src={embedUrl}
              title={live.title || "البث المباشر"}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video max-h-[480px] w-full border-0 bg-black"
            />
          )
        ) : (
          <div className="flex min-h-[180px] flex-col items-center justify-center gap-2 p-6 text-center text-zinc-400">
            <VideoOff className="h-7 w-7 text-red-400/80" />
            <p className="text-sm font-medium text-zinc-200">
              متابعة حية لأحداث الماتش، النتيجة، الأهداف، والاستراحات من لوحة الإدارة.
            </p>
            <span className="inline-flex items-center gap-1 text-xs text-zinc-400">
              <Tv className="h-3.5 w-3.5" />
              <span>يتم تحديث النتيجة وحالة الشوط والتنويهات تلقائياً لحظة بلحظة</span>
            </span>
          </div>
        )}
      </div>
    </Panel>
  );
}
