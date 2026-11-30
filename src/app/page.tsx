"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Bell,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Images,
  KeyRound,
  MapPin,
  Megaphone,
  RefreshCw,
  Send,
  Shield,
  Trophy,
  UserCheck,
} from "lucide-react";
import { AcademyEmblem, Chip, PageHead, Panel, Stat, useLive } from "@/components/hud";
import { LiveMatchHub } from "@/components/live-match-hub";

export interface AnnouncementItem {
  id: string;
  title: string;
  body: string;
  tag: string;
  date?: string;
}

export interface BestPlayerItem {
  name: string;
  position?: string;
  code?: string;
  note?: string;
}

interface TrialItem {
  id: string;
  title: string;
  date?: string;
  location?: string;
  notes?: string;
}

interface GalleryItem {
  id: string;
  title: string;
  url: string;
  caption?: string;
}

export const ANNOUNCEMENTS_STORAGE_KEY = "sma_academy_news_v1";
export const BEST_PLAYER_STORAGE_KEY = "sma_best_player_v1";
export const COACHES_STORAGE_KEY = "sma_coaches_v1";
export const EXTRA_PLAYERS_STORAGE_KEY = "sma_extra_players_v1";
export const DELETED_PLAYERS_STORAGE_KEY = "sma_deleted_players_v1";

export function readStoredAnnouncements(): AnnouncementItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(ANNOUNCEMENTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item && item.title && item.body);
    }
  } catch {}
  return [];
}

export function writeStoredAnnouncements(items: AnnouncementItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(ANNOUNCEMENTS_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

export function readBestPlayer(): BestPlayerItem | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(BEST_PLAYER_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.name === "string" && parsed.name.trim()) {
      return {
        name: parsed.name.trim(),
        position: typeof parsed.position === "string" ? parsed.position.trim() : "",
        code: typeof parsed.code === "string" ? parsed.code.trim() : "",
        note: typeof parsed.note === "string" ? parsed.note.trim() : "",
      };
    }
  } catch {}
  return null;
}

export function writeBestPlayer(item: BestPlayerItem | null) {
  if (typeof window === "undefined") return;
  try {
    if (!item || !item.name.trim()) {
      window.localStorage.removeItem(BEST_PLAYER_STORAGE_KEY);
    } else {
      window.localStorage.setItem(BEST_PLAYER_STORAGE_KEY, JSON.stringify(item));
    }
  } catch {}
}

function extractArray(raw: unknown, keys: string[]): any[] {
  if (Array.isArray(raw)) return raw;
  if (raw && typeof raw === "object") {
    const obj = raw as Record<string, unknown>;
    for (const k of keys) {
      if (Array.isArray(obj[k])) return obj[k] as any[];
    }
  }
  return [];
}

async function loadHomeFeed() {
  const [trialsRes, galleryRes] = await Promise.allSettled([
    fetch("/api/trials", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    fetch("/api/gallery", { cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const trialsArr = extractArray(trialsRes.status === "fulfilled" ? trialsRes.value : null, ["trials", "data", "items"]);
  const galleryArr = extractArray(galleryRes.status === "fulfilled" ? galleryRes.value : null, ["gallery", "images", "data", "items"]);

  const trials: TrialItem[] = trialsArr.map((t, idx) => ({
    id: String(t?.id ?? t?._id ?? `trial-${idx}`),
    title: String(t?.title ?? t?.name ?? t?.subject ?? t?.player_name ?? "اختبار أكاديمية").trim(),
    date: String(t?.date ?? t?.when ?? t?.trial_date ?? "").trim() || undefined,
    location: String(t?.location ?? t?.venue ?? t?.position ?? "").trim() || undefined,
    notes: String(t?.description ?? t?.notes ?? t?.message ?? "").trim() || undefined,
  }));

  const gallery: GalleryItem[] = galleryArr
    .map((g, idx) => ({
      id: String(g?.id ?? g?._id ?? `gal-${idx}`),
      title: String(g?.title ?? g?.name ?? g?.caption ?? `لقطة ${idx + 1}`).trim(),
      url: String(g?.url ?? g?.image_url ?? g?.imageUrl ?? g?.src ?? g?.image ?? "").trim(),
      caption: String(g?.description ?? g?.caption ?? g?.notes ?? "").trim() || undefined,
    }))
    .filter((item) => Boolean(item.url));

  const announcements = readStoredAnnouncements();
  const bestPlayer = readBestPlayer();

  return {
    announcements,
    bestPlayer,
    trials,
    gallery,
    trialsCount: trials.length,
    galleryCount: gallery.length,
  };
}

const INITIAL_FEED = {
  announcements: [] as AnnouncementItem[],
  bestPlayer: null as BestPlayerItem | null,
  trials: [] as TrialItem[],
  gallery: [] as GalleryItem[],
  trialsCount: 0,
  galleryCount: 0,
};

export default function HomePage() {
  const router = useRouter();
  const [playerCode, setPlayerCode] = useState("");
  const [rememberPlayer, setRememberPlayer] = useState(true);
  const [applicantName, setApplicantName] = useState("");
  const [applicantPosition, setApplicantPosition] = useState("");
  const [applicantPhone, setApplicantPhone] = useState("");
  const [applicantNotes, setApplicantNotes] = useState("");
  const [submittingTrial, setSubmittingTrial] = useState(false);
  const [trialFeedback, setTrialFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const feed = useLive(loadHomeFeed, INITIAL_FEED, 15000);

  useEffect(() => {
    try {
      const rem = window.localStorage.getItem("sma_remember_player_v1");
      const savedCode = window.localStorage.getItem("sma_player_code_v1") || "";
      if (rem === "0") {
        setRememberPlayer(false);
      } else if (savedCode) {
        setPlayerCode(savedCode);
        setRememberPlayer(true);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const syncAll = () => feed.reload();
    window.addEventListener("storage", syncAll);
    return () => window.removeEventListener("storage", syncAll);
  }, [feed]);

  function handlePlayerPass(e: FormEvent) {
    e.preventDefault();
    const cleaned = playerCode.trim().toUpperCase();
    if (!cleaned) {
      router.push("/player");
      return;
    }
    try {
      if (rememberPlayer && cleaned) {
        window.localStorage.setItem("sma_remember_player_v1", "1");
        window.localStorage.setItem("sma_player_code_v1", cleaned);
      } else {
        window.localStorage.setItem("sma_remember_player_v1", "0");
        window.localStorage.removeItem("sma_player_code_v1");
      }
    } catch {}
    router.push(`/player?code=${encodeURIComponent(cleaned)}`);
  }

  async function handleTrialSubmit(e: FormEvent) {
    e.preventDefault();
    const name = applicantName.trim();
    if (!name) {
      setTrialFeedback({ ok: false, text: "يرجى إدخال اسم اللاعب المتقدم." });
      return;
    }
    setSubmittingTrial(true);
    setTrialFeedback(null);
    try {
      const res = await fetch("/api/trials", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: applicantPosition.trim() ? `${name} — ${applicantPosition.trim()}` : name,
          player_name: name,
          name,
          position: applicantPosition.trim() || undefined,
          phone: applicantPhone.trim() || undefined,
          notes: applicantNotes.trim() || undefined,
          description: applicantNotes.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error("trials");
      setApplicantName("");
      setApplicantPosition("");
      setApplicantPhone("");
      setApplicantNotes("");
      setTrialFeedback({ ok: true, text: "تم تسجيل طلب الاختبار بنجاح لدى الأكاديمية." });
      feed.reload();
    } catch {
      setTrialFeedback({ ok: false, text: "تعذر إرسال طلب الاختبار حالياً. حاول مرة أخرى." });
    } finally {
      setSubmittingTrial(false);
    }
  }

  return (
    <>
      <PageHead
        title="أكاديمية المدينة المنورة"
        sub="المدينة المنورة • حي الروابي — أخبار الأكاديمية، أفضل لاعب، الاختبارات، المعرض، وبطاقات اللاعبين والمدربين."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/access" className="hud-btn" data-tone="sig">
              <KeyRound className="h-4 w-4" />
              <span>بوابة الدخول</span>
            </Link>
            <button type="button" className="hud-btn" onClick={feed.reload}>
              <RefreshCw className="h-4 w-4" />
              <span>تحديث</span>
            </button>
          </div>
        }
      />

      <LiveMatchHub />

      <div className="grid gap-5 lg:grid-cols-[1.25fr_0.95fr]">
        <Panel className="border-red-500/35">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
            <div className="flex items-center gap-3.5">
              <AcademyEmblem size="lg" />
              <div>
                <div className="hud-num text-xl font-bold tracking-wider text-white" dir="ltr">
                  ALMADINAH SPORTS ACADEMY
                </div>
                <div className="hud-dim text-xs">المدينة المنورة • حي الروابي — منظومة المتابعة والتنظيم</div>
              </div>
            </div>
            <Chip tone="sig" live>
              LIVE HUB
            </Chip>
          </div>

          <p className="hud-dim mb-5 text-sm leading-relaxed">
            منصة أكاديمية المدينة المنورة — أخبار وإعلانات رسمية، تكريم أفضل لاعب، اختبارات المواهب، معرض الصور، وتنظيم متكامل للفرق.
          </p>

          <div className="flex flex-wrap gap-2.5">
            <Link href="/coach" className="hud-btn" data-solid="">
              <Trophy className="h-4 w-4" />
              <span>لوحة المدرب</span>
            </Link>
            <Link href="/player" className="hud-btn">
              <UserCheck className="h-4 w-4" />
              <span>بطاقة اللاعب</span>
            </Link>
            <Link href="/admin" className="hud-btn">
              <Shield className="h-4 w-4" />
              <span>مركز الإدارة</span>
            </Link>
          </div>
        </Panel>

        <Panel
          title="دخول اللاعب بكود العضوية"
          aside={<Chip tone="sig">PLAYER CARD</Chip>}
          className="border-red-500/30"
        >
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            أدخل كود اللاعب الخاص بك لفتح بطاقتك والاطلاع على التحديثات الخاصة بحسابك.
          </p>
          <form onSubmit={handlePlayerPass} className="grid gap-3.5">
            <input
              className="hud-input hud-num text-lg font-bold tracking-widest uppercase"
              value={playerCode}
              onChange={(e) => setPlayerCode(e.target.value)}
              placeholder="مثال: PL-104 أو SMA-104"
              aria-label="كود اللاعب"
              autoComplete="off"
            />
            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-semibold text-zinc-200">
              <span className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={rememberPlayer}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRememberPlayer(checked);
                    try {
                      window.localStorage.setItem("sma_remember_player_v1", checked ? "1" : "0");
                      if (!checked) window.localStorage.removeItem("sma_player_code_v1");
                      else if (playerCode.trim()) window.localStorage.setItem("sma_player_code_v1", playerCode.trim().toUpperCase());
                    } catch {}
                  }}
                  className="h-4 w-4 accent-red-500"
                />
                <span>تذكرني وحفظ كود اللاعب</span>
              </span>
              {playerCode.trim() && (
                <button
                  type="button"
                  className="text-[11px] text-red-400 hover:underline"
                  onClick={(ev) => {
                    ev.preventDefault();
                    setPlayerCode("");
                    try { window.localStorage.removeItem("sma_player_code_v1"); } catch {}
                  }}
                >
                  مسح الكود
                </button>
              )}
            </label>
            <button type="submit" className="hud-btn w-full justify-center" data-solid="">
              <span>افتح بطاقتي</span>
              <ArrowLeft className="h-4 w-4" />
            </button>
          </form>
        </Panel>
      </div>

      {feed.data.bestPlayer && (
        <div className="mt-6">
          <Panel
            title="أفضل لاعب في الأكاديمية"
            aside={
              <Chip tone="ok">
                <Award className="h-3.5 w-3.5" />
                <span>BEST PLAYER</span>
              </Chip>
            }
            className="border-emerald-500/30"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-lg font-bold text-white">{feed.data.bestPlayer.name}</div>
                <div className="hud-dim mt-0.5 text-xs">
                  {feed.data.bestPlayer.position || "لاعب الأكاديمية"}
                  {feed.data.bestPlayer.code ? ` • ${feed.data.bestPlayer.code}` : ""}
                </div>
                {feed.data.bestPlayer.note && (
                  <p className="hud-dim mt-1.5 text-sm leading-relaxed">{feed.data.bestPlayer.note}</p>
                )}
              </div>
              <Chip tone="ok">تكريم الأكاديمية</Chip>
            </div>
          </Panel>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Stat label="المنشورات" value={feed.data.announcements.length} tone="sig" />
        <Stat label="الاختبارات" value={feed.data.trialsCount} tone="wait" />
        <Stat label="عناصر المعرض" value={feed.data.galleryCount} tone="ok" />
      </div>

      <div className="mt-7">
        <Panel
          title="منشورات وأخبار الأكاديمية"
          aside={
            <Chip tone="sig" live>
              <Megaphone className="h-3.5 w-3.5" />
              <span>أخبار رسمية</span>
            </Chip>
          }
        >
          {feed.data.announcements.length > 0 ? (
            <div className="grid gap-3.5 md:grid-cols-2 lg:grid-cols-3">
              {feed.data.announcements.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-white/10 bg-black/45 p-4"
                >
                  <div>
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                      <Chip tone="sig">
                        <Bell className="h-3 w-3" />
                        <span>{item.tag || "خبر الأكاديمية"}</span>
                      </Chip>
                      {item.date && (
                        <span className="hud-dim flex items-center gap-1 text-xs">
                          <Calendar className="h-3 w-3" />
                          <span className="hud-num">{item.date}</span>
                        </span>
                      )}
                    </div>
                    <h3 className="mb-1.5 text-base font-bold text-white">{item.title}</h3>
                    <p className="hud-dim text-sm leading-relaxed">{item.body}</p>
                  </div>
                  <div className="hud-dim mt-3 flex items-center gap-1.5 border-t border-white/10 pt-2.5 text-xs">
                    <MapPin className="h-3.5 w-3.5 text-red-400" />
                    <span>أكاديمية المدينة المنورة • حي الروابي</span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-5 text-center">
              <p className="hud-dim text-sm">
                لا توجد منشورات حالياً. يمكن للإدارة رفع المنشورات المهمة من لوحة الإدارة.
              </p>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-7 grid gap-5 lg:grid-cols-[1.15fr_1fr]">
        <Panel
          title="الاختبارات والتقديم للأكاديمية"
          aside={
            <Chip tone="wait">
              <ClipboardList className="h-3.5 w-3.5" />
              <span>TRIALS</span>
            </Chip>
          }
        >
          {feed.data.trials.length > 0 && (
            <div className="mb-5 grid gap-2.5">
              {feed.data.trials.map((trial) => (
                <div key={trial.id} className="rounded-xl border border-white/10 bg-black/45 p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-white">{trial.title}</span>
                    {trial.date && (
                      <span className="hud-dim hud-num text-xs">
                        {trial.date}
                        {trial.location ? ` • ${trial.location}` : ""}
                      </span>
                    )}
                  </div>
                  {trial.notes && <p className="hud-dim mt-1 text-xs leading-relaxed">{trial.notes}</p>}
                </div>
              ))}
            </div>
          )}

          <form onSubmit={handleTrialSubmit} className="grid gap-3.5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor="trial-name" className="hud-dim mb-1 block text-xs font-semibold">
                  اسم اللاعب
                </label>
                <input
                  id="trial-name"
                  className="hud-input text-sm"
                  value={applicantName}
                  onChange={(e) => setApplicantName(e.target.value)}
                  placeholder="الاسم الثلاثي"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="trial-position" className="hud-dim mb-1 block text-xs font-semibold">
                  المركز أو الفئة العمرية
                </label>
                <input
                  id="trial-position"
                  className="hud-input text-sm"
                  value={applicantPosition}
                  onChange={(e) => setApplicantPosition(e.target.value)}
                  placeholder="مثال: مهاجم / مواليد 2010"
                  autoComplete="off"
                />
              </div>
            </div>

            <div>
              <label htmlFor="trial-phone" className="hud-dim mb-1 block text-xs font-semibold">
                رقم التواصل
              </label>
              <input
                id="trial-phone"
                className="hud-input hud-num text-sm"
                value={applicantPhone}
                onChange={(e) => setApplicantPhone(e.target.value)}
                placeholder="05xxxxxxxx"
                autoComplete="off"
              />
            </div>

            <div>
              <label htmlFor="trial-notes" className="hud-dim mb-1 block text-xs font-semibold">
                ملاحظات إضافية
              </label>
              <input
                id="trial-notes"
                className="hud-input text-sm"
                value={applicantNotes}
                onChange={(e) => setApplicantNotes(e.target.value)}
                placeholder="خبرة سابقة أو الموعد المناسب للاختبار..."
                autoComplete="off"
              />
            </div>

            {trialFeedback && (
              <p
                role="status"
                className={
                  trialFeedback.ok
                    ? "flex items-center gap-1.5 text-xs font-semibold text-emerald-400"
                    : "text-xs font-semibold text-red-400"
                }
              >
                {trialFeedback.ok && <CheckCircle2 className="h-4 w-4 shrink-0" />}
                <span>{trialFeedback.text}</span>
              </p>
            )}

            <button type="submit" className="hud-btn w-full justify-center" data-solid="" disabled={submittingTrial}>
              <Send className="h-4 w-4" />
              <span>{submittingTrial ? "جارٍ الإرسال..." : "إرسال طلب اختبار"}</span>
            </button>
          </form>
        </Panel>

        <Panel
          title="معرض صور الأكاديمية"
          aside={
            <Chip tone="sig">
              <Images className="h-3.5 w-3.5" />
              <span>GALLERY ({feed.data.gallery.length})</span>
            </Chip>
          }
        >
          {feed.data.gallery.length > 0 ? (
            <div className="grid gap-3.5 sm:grid-cols-2">
              {feed.data.gallery.map((img) => {
                const failed = Boolean(brokenImages[img.id]);
                return (
                  <div
                    key={img.id}
                    className="overflow-hidden rounded-2xl border border-white/10 bg-black/45"
                  >
                    {!failed ? (
                      <img
                        src={img.url}
                        alt={img.title}
                        className="h-40 w-full object-cover"
                        loading="lazy"
                        onError={() => setBrokenImages((prev) => ({ ...prev, [img.id]: true }))}
                      />
                    ) : (
                      <div className="hud-dim flex h-40 w-full items-center justify-center bg-black/60 text-xs">
                        تعذر تحميل الصورة
                      </div>
                    )}
                    <div className="p-3">
                      <div className="truncate text-sm font-bold text-white">{img.title}</div>
                      {img.caption && img.caption !== img.title && (
                        <p className="hud-dim mt-1 line-clamp-2 text-xs">{img.caption}</p>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-black/40 p-5 text-center">
              <p className="hud-dim text-sm">
                لا توجد صور منشورة في معرض الأكاديمية حالياً. أي صور تُضاف من الإدارة ستظهر هنا تلقائياً.
              </p>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-3">
        <Panel title="لوحة المدرب" aside={<Chip tone="sig">COACH HUB</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            متابعة جاهزية اللاعبين، إرسال التنبيهات الفورية، وإدارة الماتشات الخاصة بالفرق للمصرح لهم.
          </p>
          <Link href="/coach" className="hud-btn w-full justify-center">
            <Trophy className="h-4 w-4" />
            <span>الدخول للوحة المدرب</span>
          </Link>
        </Panel>

        <Panel title="بطاقة اللاعب" aside={<Chip tone="ok">PLAYER PASS</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            عرض بطاقة العضوية ومتابعة التحديثات والاستدعاءات الخاصة باللاعب برقم العضوية.
          </p>
          <Link href="/player" className="hud-btn w-full justify-center">
            <UserCheck className="h-4 w-4" />
            <span>فتح بوابة اللاعب</span>
          </Link>
        </Panel>

        <Panel title="مركز الإدارة" aside={<Chip tone="wait">CONTROL CENTER</Chip>}>
          <p className="hud-dim mb-4 text-sm leading-relaxed">
            إدارة اللاعبين والمدربين والمنشورات وصور المعرض وأفضل لاعب من لوحة الإدارة.
          </p>
          <div className="flex gap-2">
            <Link href="/admin" className="hud-btn flex-1 justify-center">
              <Shield className="h-4 w-4" />
              <span>الإدارة</span>
            </Link>
            <Link href="/access" className="hud-btn flex-1 justify-center">
              <ClipboardList className="h-4 w-4" />
              <span>الدخول</span>
            </Link>
          </div>
        </Panel>
      </div>
    </>
  );
}
