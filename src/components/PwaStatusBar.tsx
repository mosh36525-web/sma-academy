"use client";

import React, { useEffect, useState } from "react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

export default function PwaStatusBar() {
  const [isOnline, setIsOnline] = useState<boolean>(true);
  const [installPrompt, setInstallPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstalled, setIsInstalled] = useState<boolean>(false);
  const [installing, setInstalling] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    setIsOnline(typeof navigator !== "undefined" ? navigator.onLine : true);

    const standalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      Boolean((navigator as unknown as { standalone?: boolean })?.standalone);
    if (standalone) {
      setIsInstalled(true);
    }

    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setInstallPrompt(null);
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    window.addEventListener("appinstalled", handleAppInstalled);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
      window.removeEventListener("appinstalled", handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (!installPrompt) return;
    setInstalling(true);
    try {
      await installPrompt.prompt();
      const choice = await installPrompt.userChoice;
      if (choice.outcome === "accepted") {
        setInstallPrompt(null);
      }
    } catch {
      // ignore prompt error
    } finally {
      setInstalling(false);
    }
  };

  return (
    <div
      dir="rtl"
      className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-800/90 bg-slate-900/75 px-3.5 py-2 text-xs font-bold"
    >
      <div className="flex items-center gap-2">
        <span
          className={`inline-block h-2.5 w-2.5 rounded-full ${
            isOnline ? "bg-emerald-400" : "bg-rose-400 animate-pulse"
          }`}
        />
        <span className={isOnline ? "text-emerald-300" : "text-rose-300"}>
          {isOnline ? "متصل بالشبكة (Online)" : "غير متصل بالشبكة (Offline) — وضع عدم الاتصال"}
        </span>
      </div>

      <div className="flex items-center gap-2">
        {!isInstalled && installPrompt && (
          <button
            type="button"
            disabled={installing}
            onClick={() => void handleInstallClick()}
            className="px-3 py-1 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-xs font-extrabold transition disabled:opacity-60"
          >
            {installing ? "جاري التثبيت..." : "تثبيت تطبيق SMA"}
          </button>
        )}
        {isInstalled && (
          <span className="px-2.5 py-1 rounded-xl bg-slate-800 text-slate-300 text-[11px] font-bold">
            التطبيق مثبت
          </span>
        )}
      </div>
    </div>
  );
}
