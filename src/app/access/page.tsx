"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ArrowLeft, KeyRound, ShieldCheck, UserCheck, Users } from "lucide-react";
import { AcademyEmblem, Chip, PageHead, Panel } from "@/components/hud";

export default function AccessGatewayPage() {
  const router = useRouter();
  const [role, setRole] = useState<"player" | "coach">("player");
  const [playerCode, setPlayerCode] = useState("");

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