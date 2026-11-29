"use client";


declare global { interface Window { __SMA_REMEMBER__?: { getSaved: (k: string) => string; getRemember: (k: string) => boolean; set: (k: string, v: string, r: boolean) => void }; } }

// Auto-remember helper injected for coach / access / player portals
if (typeof window !== "undefined") {
  window.__SMA_REMEMBER__ = {
    getSaved(key: string) {
      try {
        if (window.localStorage.getItem("sma_rem_" + key) === "0") return "";
        return window.localStorage.getItem("sma_code_" + key) || "";
      } catch { return ""; }
    },
    getRemember(key: string) {
      try {
        return window.localStorage.getItem("sma_rem_" + key) !== "0";
      } catch { return true; }
    },
    set(key: string, value: string, remember: boolean) {
      try {
        window.localStorage.setItem("sma_rem_" + key, remember ? "1" : "0");
        if (remember && value.trim()) {
          window.localStorage.setItem("sma_code_" + key, value.trim().toUpperCase());
        } else {
          window.localStorage.removeItem("sma_code_" + key);
        }
      } catch {}
    }
  };
}

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck, Users } from "lucide-react";
import { AcademyEmblem, Chip, PageHead, Panel } from "@/components/hud";

export default function AccessGatewayPage() {
  const router = useRouter();
  const [role, setRole] = useState<"player" | "coach">("player");
  const [playerCode, setPlayerCode] = useState("");
  const [remember_src_app_access_page_tsx, setRemember_src_app_access_page_tsx] = useState<boolean>(() => typeof window !== "undefined" && window.__SMA_REMEMBER__ ? window.__SMA_REMEMBER__.getRemember("src_app_access_page_tsx") : true);

  function handlePlayerEnter(e: FormEvent) {
    e.preventDefault();
    const cleaned = playerCode.trim().toUpperCase();
    if (!cleaned) {
      router.push("/player");
      return;
    }
    try {
      window.localStorage.setItem("sma_player_code_v1", cleaned);
    } catch {
      // ignore
    }
    router.push(`/player?code=${encodeURIComponent(cleaned)}`);
  }

  return (
    <>
      <PageHead
        title="تسجيل الدخول — المدرب واللاعبون"
        sub="واجهة دخول مخصصة للمدرب واللاعبين بتصميم موحد وسريع، مستقلة عن لوحة الإدارة."
      />

      <div className="mx-auto max-w-2xl">
        <Panel className="border-red-500/35">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3.5">
              <AcademyEmblem size="md" />
              <div>
                <div className="text-xl font-bold text-white">ALMADINAH ACADEMY</div>
                <div className="hud-dim text-xs">بوابة دخول المدرب واللاعبين</div>
              </div>
            </div>
            <Chip tone="sig" live>
              COACH & PLAYER
            </Chip>
          </div>

          <div className="mb-5 grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setRole("player")}
              className="hud-btn w-full justify-center"
              data-solid={role === "player" ? "" : undefined}
              data-tone={role === "player" ? "sig" : undefined}
            >
              <Users className="h-4 w-4" />
              <span>دخول اللاعب</span>
            </button>

            <button
              type="button"
              onClick={() => setRole("coach")}
              className="hud-btn w-full justify-center"
              data-solid={role === "coach" ? "" : undefined}
              data-tone={role === "coach" ? "sig" : undefined}
            >
              <ShieldCheck className="h-4 w-4" />
              <span>دخول المدرب</span>
            </button>
          </div>

          {role === "player" ? (
            <form onSubmit={handlePlayerEnter} className="grid gap-4">
              <div>
                <label htmlFor="gateway-player-code" className="hud-dim mb-1.5 block text-xs font-semibold">
                  أدخل كود اللاعب
                </label>
                <div className="relative">
                  <input
                    id="gateway-player-code"
                    className="hud-input hud-num text-lg font-bold tracking-widest uppercase"
                    value={playerCode}
                    onChange={(e) => setPlayerCode(e.target.value)}
                    placeholder="مثال: SMA-104"
                    autoComplete="off"
                  />
                </div>
              </div>

              <label className="my-2 flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-semibold text-zinc-200">
          <input
            type="checkbox"
            checked={remember_src_app_access_page_tsx}
            onChange={(e) => {
              const checked = e.target.checked;
              setRemember_src_app_access_page_tsx(checked);
              const inp = document.querySelector('input[type="password"], input[type="text"]') as HTMLInputElement | null;
              window.__SMA_REMEMBER__?.set("src_app_access_page_tsx", inp?.value || "", checked);
            }}
            className="h-4 w-4 accent-red-500"
          />
          <span>تذكرني وحفظ الكود</span>
        </label>
        <button type="submit" className="hud-btn w-full justify-center" data-solid="">
                <UserCheck className="h-4 w-4" />
                <span>الانتقال إلى بطاقة اللاعب</span>
              </button>
            </form>
          ) : (
            <div className="grid gap-4 rounded-2xl border border-white/10 bg-black/40 p-4">
              <div className="flex items-center gap-2.5 text-sm font-semibold text-white">
                <KeyRound className="h-4 w-4 text-red-400" />
                <span>الدخول إلى لوحة متابعة المدرب</span>
              </div>
              <p className="hud-dim text-xs leading-relaxed">
                انتقل إلى صفحة المدرب لإدخال رمز الوصول الخاص بالمدرب، متابعة نسب الجاهزية، إرسال التنبيهات، وإنهاء الماتشات.
              </p>
              <Link href="/coach" className="hud-btn w-full justify-center" data-solid="">
                <span>فتح شاشة دخول المدرب</span>
                <ArrowLeft className="h-4 w-4" />
              </Link>
            </div>
          )}
        </Panel>
      </div>
    </>
  );
}