"use client";

import { CallupsStudio } from "@/components/callups-studio";
import { useEffect, useState, type FormEvent } from "react";
import {
  Award,
  BellRing,
  Images,
  Lock,
  LogOut,
  KeyRound, Megaphone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import { loadAdminStats, loadPlayers, playerLink, sendNtfy, SITE_URL, type AdminStats, type Player } from "@/lib/api";
import { Chip, CopyButton, PageHead, Panel, Stat, useLive } from "@/components/hud";
import {
  COACHES_STORAGE_KEY,
  DELETED_PLAYERS_STORAGE_KEY,
  EXTRA_PLAYERS_STORAGE_KEY,
  readBestPlayer,
  readStoredAnnouncements,
  writeBestPlayer,
  writeStoredAnnouncements,
  type AnnouncementItem,
  type BestPlayerItem,
} from "@/app/page";

interface CoachItem {
  id: string;
  name: string;
  role: string;
  code?: string;
}

interface GalleryAdminItem {
  id: string;
  title: string;
  url: string;
  caption?: string;
}

const ADMIN_AUTH_KEY = "sma_admin_auth_v1";
const ADMIN_REMEMBER_KEY = "sma_admin_remember_v1";
const ADMIN_SAVED_PIN_KEY = "sma_admin_saved_pin_v1";
const ADMIN_CUSTOM_PIN_KEY = "sma_admin_custom_pin_v1";

function getActiveAdminPin(): string {
  if (typeof window === "undefined") return DEFAULT_ADMIN_PIN;
  try {
    const custom = (window.localStorage.getItem(ADMIN_CUSTOM_PIN_KEY) || "").trim().toUpperCase();
    if (custom) return custom;
  } catch {}
  return DEFAULT_ADMIN_PIN;
}
const COACHES_SEEDED_KEY = "sma_coaches_seeded_v1";
const EXTRA_PLAYERS_SEEDED_KEY = "sma_extra_players_seeded_v1";
const DEFAULT_ADMIN_PIN = (process.env.NEXT_PUBLIC_ADMIN_PIN || "").trim().toUpperCase();

const SAMPLE_COACHES: CoachItem[] = [
  { id: "coach-demo-1", name: "كابتن أحمد المنصور", role: "المدير الفني للأكاديمية", code: "CH-101" },
  { id: "coach-demo-2", name: "كابتن محمود السالم", role: "مدرب اللياقة والناشئين", code: "CH-102" },
  { id: "coach-demo-3", name: "كابتن ياسر الحربي", role: "مدرب حراس المرمى", code: "CH-103" },
];

const SAMPLE_PLAYERS: Player[] = [
  { id: "demo-pl-1", name: "فهد العتيبي", code: "SMA-301", position: "مهاجم" },
  { id: "demo-pl-2", name: "سالم القحطاني", code: "SMA-302", position: "وسط" },
  { id: "demo-pl-3", name: "عبدالله الشمري", code: "SMA-303", position: "مدافع" },
];

const EMPTY: AdminStats = {
  counts: { players: null, trials: null, gallery: null, admins: null, activeCallups: null },
  health: [],
};


function readCoaches(): CoachItem[] {
  if (typeof window === "undefined") return SAMPLE_COACHES;
  try {
    const raw = window.localStorage.getItem(COACHES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((c) => c && c.name);
      }
    }
    const seeded = window.localStorage.getItem(COACHES_SEEDED_KEY);
    if (!seeded) {
      window.localStorage.setItem(COACHES_STORAGE_KEY, JSON.stringify(SAMPLE_COACHES));
      window.localStorage.setItem(COACHES_SEEDED_KEY, "1");
      return SAMPLE_COACHES;
    }
  } catch {}
  return [];
}

function writeCoaches(list: CoachItem[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(COACHES_STORAGE_KEY, JSON.stringify(list));
    window.localStorage.setItem(COACHES_SEEDED_KEY, "1");
  } catch {}
}

function readExtraPlayers(): Player[] {
  if (typeof window === "undefined") return SAMPLE_PLAYERS;
  try {
    const raw = window.localStorage.getItem(EXTRA_PLAYERS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter((p) => p && p.name);
      }
    }
    const seeded = window.localStorage.getItem(EXTRA_PLAYERS_SEEDED_KEY);
    if (!seeded) {
      window.localStorage.setItem(EXTRA_PLAYERS_STORAGE_KEY, JSON.stringify(SAMPLE_PLAYERS));
      window.localStorage.setItem(EXTRA_PLAYERS_SEEDED_KEY, "1");
      return SAMPLE_PLAYERS;
    }
  } catch {}
  return [];
}

function writeExtraPlayers(list: Player[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(EXTRA_PLAYERS_STORAGE_KEY, JSON.stringify(list));
    window.localStorage.setItem(EXTRA_PLAYERS_SEEDED_KEY, "1");
  } catch {}
}

function readDeletedPlayerKeys(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(DELETED_PLAYERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function writeDeletedPlayerKeys(keys: string[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(DELETED_PLAYERS_STORAGE_KEY, JSON.stringify(keys));
  } catch {}
}

function AdminDashboardContent({ onLogout }: { onLogout: () => void }) {

  const [liveActive, setLiveActive] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveTeams, setLiveTeams] = useState("");
  const [liveScore, setLiveScore] = useState("0 - 0");
  const [liveStatusLabel, setLiveStatusLabel] = useState("مباشر");
  const [liveStreamUrl, setLiveStreamUrl] = useState("");
  const [liveNotes, setLiveNotes] = useState("");
  const [liveSaving, setLiveSaving] = useState(false);
  const [liveFeedback, setLiveFeedback] = useState("");

  useEffect(() => {
    let alive = true;
    fetch("/api/live", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const cur = d?.live ?? d?.data;
        if (alive && cur && typeof cur === "object") {
          setLiveActive(Boolean(cur.active));
          setLiveTitle(String(cur.title ?? ""));
          setLiveTeams(String(cur.teams ?? ""));
          setLiveScore(String(cur.score ?? "0 - 0"));
          setLiveStatusLabel(String(cur.statusLabel ?? "مباشر"));
          setLiveStreamUrl(String(cur.streamUrl ?? ""));
          setLiveNotes(String(cur.notes ?? ""));
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  async function saveLiveMatch(nextActive: boolean, actionMode: "start" | "score" | "stop" = "start") {
    setLiveSaving(true);
    setLiveFeedback("");
    try {
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: actionMode,
          active: nextActive,
          title: liveTitle.trim() || "مباراة الأكاديمية المباشرة",
          teams: liveTeams.trim(),
          score: liveScore.trim() || "0 - 0",
          statusLabel: liveStatusLabel.trim() || "مباشر",
          streamUrl: liveStreamUrl.trim(),
          notes: liveNotes.trim(),
        }),
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        setLiveFeedback(json?.error || "تعذر حفظ حالة اللايف");
        return;
      }
      const updated = json?.live ?? json?.data;
      if (updated) {
        setLiveActive(Boolean(updated.active));
        if (typeof updated.score === "string") setLiveScore(updated.score);
        if (typeof updated.statusLabel === "string") setLiveStatusLabel(updated.statusLabel);
      } else {
        setLiveActive(nextActive);
      }
      setLiveFeedback(
        actionMode === "stop" || !nextActive
          ? "تم إيقاف البث المباشر للزوار."
          : actionMode === "score"
            ? "تم تحديث النتيجة وحالة الماتش فوراً."
            : "تم فتح وتحديث البث المباشر للزوار بنجاح."
      );
    } catch {
      setLiveFeedback("حدث خطأ أثناء الاتصال بخادم اللايف");
    } finally {
      setLiveSaving(false);
    }
  }

  const stats = useLive(loadAdminStats, EMPTY, 30000);
  const players = useLive(loadPlayers, [] as Player[], 60000);

  const [extraPlayers, setExtraPlayers] = useState<Player[]>(() => readExtraPlayers());
  const [deletedPlayerKeys, setDeletedPlayerKeys] = useState<string[]>(() => readDeletedPlayerKeys());
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerPos, setNewPlayerPos] = useState("وسط");
  const [newPlayerCode, setNewPlayerCode] = useState("");
  const [playerMsg, setPlayerMsg] = useState("");
  const [bulkPlayersText, setBulkPlayersText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [perm, setPerm] = useState("—");

  const [coaches, setCoaches] = useState<CoachItem[]>(() => readCoaches());
  const [coachName, setCoachName] = useState("");
  const [coachRole, setCoachRole] = useState("مدرب فريق");
  const [coachCode, setCoachCode] = useState("");
  const [coachMsg, setCoachMsg] = useState("");

  const [newsList, setNewsList] = useState<AnnouncementItem[]>(() => readStoredAnnouncements());
  const [newsTitle, setNewsTitle] = useState("");
  const [newsTag, setNewsTag] = useState("منشور مهم");
  const [newsDate, setNewsDate] = useState("");
  const [newsBody, setNewsBody] = useState("");
  const [newsMsg, setNewsMsg] = useState("");

  const [galleryList, setGalleryList] = useState<GalleryAdminItem[]>([]);
  const [galTitle, setGalTitle] = useState("");
  const [galUrl, setGalUrl] = useState("");
  const [galCaption, setGalCaption] = useState("");
  const [galMsg, setGalMsg] = useState("");

  const [bestPlayer, setBestPlayer] = useState<BestPlayerItem | null>(() => readBestPlayer());
  const [bpName, setBpName] = useState(() => readBestPlayer()?.name || "");
  const [bpPosition, setBpPosition] = useState(() => readBestPlayer()?.position || "");
  const [bpCode, setBpCode] = useState(() => readBestPlayer()?.code || "");
  const [bpNote, setBpNote] = useState(() => readBestPlayer()?.note || "");
  const [bpMsg, setBpMsg] = useState("");

  const [currentPinInput, setCurrentPinInput] = useState("");
  const [newPinInput, setNewPinInput] = useState("");
  const [confirmPinInput, setConfirmPinInput] = useState("");
  const [pinChangeMsg, setPinChangeMsg] = useState<{ ok: boolean; text: string } | null>(null);


  async function loadGalleryItems() {
    try {
      const res = await fetch("/api/gallery", { cache: "no-store" });
      if (!res.ok) return;
      const raw = await res.json();
      const arr = Array.isArray(raw)
        ? raw
        : Array.isArray(raw?.gallery)
          ? raw.gallery
          : Array.isArray(raw?.images)
            ? raw.images
            : Array.isArray(raw?.data)
              ? raw.data
              : [];
      setGalleryList(
        arr
          .map((g: any, idx: number) => ({
            id: String(g?.id ?? g?._id ?? `gal-${idx}`),
            title: String(g?.title ?? g?.name ?? g?.caption ?? `صورة ${idx + 1}`).trim(),
            url: String(g?.url ?? g?.image_url ?? g?.imageUrl ?? g?.src ?? g?.image ?? "").trim(),
            caption: String(g?.description ?? g?.caption ?? g?.notes ?? "").trim() || undefined,
          }))
          .filter((item: GalleryAdminItem) => Boolean(item.url))
      );
    } catch {}
  }

  useEffect(() => {
    setCoaches(readCoaches());
    setExtraPlayers(readExtraPlayers());
    setDeletedPlayerKeys(readDeletedPlayerKeys());
    setNewsList(readStoredAnnouncements());
    const savedBp = readBestPlayer();
    setBestPlayer(savedBp);
    if (savedBp) {
      setBpName(savedBp.name || "");
      setBpPosition(savedBp.position || "");
      setBpCode(savedBp.code || "");
      setBpNote(savedBp.note || "");
    }
    loadGalleryItems();
  }, []);

  useEffect(() => {
    if (typeof Notification === "undefined") setPerm("N/A");
    else if (Notification.permission === "granted") setPerm("ON");
    else if (Notification.permission === "denied") setPerm("BLOCKED");
    else setPerm("OFF");
  }, []);

  const combinedPlayers: Player[] = [...extraPlayers, ...players.data];

  const visiblePlayers = combinedPlayers.filter((p, idx) => {
    const key = String(p.id || p.code || `${p.name}-${idx}`);
    return !deletedPlayerKeys.includes(key);
  });

  const filteredPlayers = visiblePlayers.filter((p) => {
    const s = q.trim().toLowerCase();
    return (
      !s ||
      p.name.toLowerCase().includes(s) ||
      p.code.toLowerCase().includes(s) ||
      p.position.toLowerCase().includes(s)
    );
  });

  async function handleAddPlayer(e: FormEvent) {
    e.preventDefault();
    const name = newPlayerName.trim();
    if (!name) {
      setPlayerMsg("اكتب اسم اللاعب أولاً.");
      return;
    }
    const code = newPlayerCode.trim().toUpperCase() || `SMA-${Math.floor(400 + Math.random() * 599)}`;
    const position = newPlayerPos.trim() || "لاعب";
    const id = `pl-${Date.now()}`;

    try {
      await fetch("/api/players", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, name, code, position }),
      });
    } catch {}

    const created: Player = { id, name, code, position };
    const updatedExtras = [created, ...extraPlayers];
    setExtraPlayers(updatedExtras);
    writeExtraPlayers(updatedExtras);
    setNewPlayerName("");
    setNewPlayerCode("");
    setPlayerMsg(`تمت إضافة اللاعب: ${name}`);
  }

            <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">إضافة جماعية سريعة + تصدير الأكواد</span>
                <button
                  type="button"
                  className="hud-btn h-7 px-2.5 text-xs"
                  onClick={exportPlayersCsv}
                >
                  <span>تصدير CSV</span>
                </button>
              </div>
              <textarea
                className="hud-input min-h-[84px] text-xs leading-relaxed"
                value={bulkPlayersText}
                onChange={(e) => setBulkPlayersText(e.target.value)}
                placeholder={"مثال (كل لاعب في سطر):\nأحمد حسن - رقم 7 - 15 سنة - جناح\nكريم محمود - رقم 10 - 16 سنة - وسط"}
              />
              <button
                type="button"
                className="hud-btn mt-2 h-8 px-3 text-xs"
                data-solid=""
                disabled={bulkBusy}
                onClick={handleBulkAddPlayers}
              >
                <span>{bulkBusy ? "جارٍ الإضافة..." : "إضافة القائمة وتوليد الأكواد"}</span>
              </button>
            </div>



  function exportPlayersCsv() {
    const rows = visiblePlayers.map((pl) => {
      const link = pl.code ? playerLink(pl.code) : "";
      return [pl.name || "", pl.code || "", pl.position || "", link];
    });
    const header = ["الاسم", "كود اللاعب", "المركز / البيانات", "رابط بوابة اللاعب"];
    const csvLines = [header, ...rows]
      .map((cols) =>
        cols
          .map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`)
          .join(",")
      )
      .join("\n");
    const blob = new Blob(["\uFEFF" + csvLines], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "sma-players-codes.csv";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setPlayerMsg(`تم تصدير ${visiblePlayers.length} لاعب بصيغة CSV.`);
  }

  async function handleBulkAddPlayers() {
    const lines = bulkPlayersText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setPlayerMsg("الصق أسماء اللاعبين أولاً (لاعب واحد في كل سطر).");
      return;
    }

    setBulkBusy(true);
    const createdList: Player[] = [];
    const usedCodes = new Set(visiblePlayers.map((pl) => String(pl.code || "").toUpperCase()));

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(/[|،,-]+/).map((s) => s.trim()).filter(Boolean);
      const name = parts[0] || "";
      if (!name) continue;
      const meta = parts.slice(1).join(" • ");
      const position = meta || "لاعب";

      let generatedCode = "";
      for (let attempt = 0; attempt < 25; attempt++) {
        const candidate = `SMA-${Math.floor(1000 + Math.random() * 9000)}`;
        if (!usedCodes.has(candidate)) {
          generatedCode = candidate;
          usedCodes.add(candidate);
          break;
        }
      }
      if (!generatedCode) {
        generatedCode = `SMA-${Date.now().toString().slice(-4)}-${i + 1}`;
      }

      const id = `pl-${Date.now()}-${i}`;
      try {
        await fetch("/api/players", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id, name, code: generatedCode, position }),
        });
      } catch {}

      createdList.push({ id, name, code: generatedCode, position });
    }

    if (createdList.length > 0) {
      const updatedExtras = [...createdList, ...extraPlayers];
      setExtraPlayers(updatedExtras);
      writeExtraPlayers(updatedExtras);
      setBulkPlayersText("");
      setPlayerMsg(`تمت إضافة ${createdList.length} لاعب وتوليد أكوادهم بنجاح.`);
    }
    setBulkBusy(false);
  }

  async function handleDeletePlayer(player: Player, idx: number) {
    const key = String(player.id || player.code || `${player.name}-${idx}`);
    if (player.id) {
      try {
        await fetch(`/api/players?id=${encodeURIComponent(String(player.id))}`, { method: "DELETE" });
      } catch {}
    }
    const filteredExtras = extraPlayers.filter((ep) => String(ep.id || ep.code) !== String(player.id || player.code));
    if (filteredExtras.length !== extraPlayers.length) {
      setExtraPlayers(filteredExtras);
      writeExtraPlayers(filteredExtras);
    }
    const updatedDeleted = [...deletedPlayerKeys, key];
    setDeletedPlayerKeys(updatedDeleted);
    writeDeletedPlayerKeys(updatedDeleted);
    setPlayerMsg(`تم حذف اللاعب: ${player.name}`);
  }

  function handleAddCoach(e: FormEvent) {
    e.preventDefault();
    const name = coachName.trim();
    if (!name) {
      setCoachMsg("أدخل اسم المدرب أولاً.");
      return;
    }
    const item: CoachItem = {
      id: `coach-${Date.now()}`,
      name,
      role: coachRole.trim() || "مدرب فريق",
      code: coachCode.trim().toUpperCase() || undefined,
    };
    const updated = [item, ...coaches];
    setCoaches(updated);
    writeCoaches(updated);
    setCoachName("");
    setCoachCode("");
    setCoachMsg("تمت إضافة المدرب إلى القائمة.");
  }

  function handleDeleteCoach(id: string) {
    const updated = coaches.filter((c) => c.id !== id);
    setCoaches(updated);
    writeCoaches(updated);
    setCoachMsg("تم حذف المدرب من القائمة.");
  }

  function handleAddNews(e: FormEvent) {
    e.preventDefault();
    const title = newsTitle.trim();
    const body = newsBody.trim();
    if (!title || !body) {
      setNewsMsg("يرجى كتابة عنوان المنشور ونص المنشور.");
      return;
    }
    const newItem: AnnouncementItem = {
      id: `news-${Date.now()}`,
      title,
      body,
      tag: newsTag.trim() || "منشور مهم",
      date: newsDate.trim() || "المدينة المنورة",
    };
    const updated = [newItem, ...newsList];
    setNewsList(updated);
    writeStoredAnnouncements(updated);
    setNewsTitle("");
    setNewsDate("");
    setNewsBody("");
    setNewsMsg("تم رفع المنشور المهم ونشره في الصفحة الرئيسية.");
  }

  function handleDeleteNews(id: string) {
    const updated = newsList.filter((item) => item.id !== id);
    setNewsList(updated);
    writeStoredAnnouncements(updated);
    setNewsMsg("تم مسح المنشور.");
  }

  async function handleAddGallery(e: FormEvent) {
    e.preventDefault();
    const url = galUrl.trim();
    if (!url) {
      setGalMsg("يرجى إدخال رابط الصورة.");
      return;
    }
    const title = galTitle.trim() || "صورة من الأكاديمية";
    const caption = galCaption.trim() || undefined;
    try {
      const res = await fetch("/api/gallery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, url, image_url: url, caption, description: caption }),
      });
      if (res.ok) {
        setGalTitle("");
        setGalUrl("");
        setGalCaption("");
        setGalMsg("تمت إضافة الصورة إلى معرض الأكاديمية.");
        await loadGalleryItems();
        stats.reload();
        return;
      }
    } catch {}
    setGalleryList((prev) => [{ id: `gal-${Date.now()}`, title, url, caption }, ...prev]);
    setGalTitle("");
    setGalUrl("");
    setGalCaption("");
    setGalMsg("تمت إضافة الصورة للمعرض.");
  }

  async function handleDeleteGallery(item: GalleryAdminItem) {
    try {
      await fetch(`/api/gallery?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    } catch {}
    setGalleryList((prev) => prev.filter((g) => g.id !== item.id));
    stats.reload();
    setGalMsg("تم حذف الصورة من المعرض.");
  }

  function handleSaveBestPlayer(e: FormEvent) {
    e.preventDefault();
    const name = bpName.trim();
    if (!name) {
      writeBestPlayer(null);
      setBestPlayer(null);
      setBpMsg("تمت إزالة أفضل لاعب.");
      return;
    }
    const item: BestPlayerItem = {
      name,
      position: bpPosition.trim() || undefined,
      code: bpCode.trim().toUpperCase() || undefined,
      note: bpNote.trim() || undefined,
    };
    writeBestPlayer(item);
    setBestPlayer(item);
    setBpMsg("تم حفظ أفضل لاعب وعرضه في الصفحة الرئيسية.");
  }

  function handleClearBestPlayer() {
    writeBestPlayer(null);
    setBestPlayer(null);
    setBpName("");
    setBpPosition("");
    setBpCode("");
    setBpNote("");
    setBpMsg("تم مسح بيانات أفضل لاعب.");
  }


  function handleChangeAdminPin(e: FormEvent) {
    e.preventDefault();
    setPinChangeMsg(null);
    const activePin = getActiveAdminPin();
    const curClean = currentPinInput.trim().toUpperCase();
    const nextClean = newPinInput.trim().toUpperCase();
    const confClean = confirmPinInput.trim().toUpperCase();

    if (activePin && curClean !== activePin) {
      setPinChangeMsg({ ok: false, text: "الرمز الحالي غير صحيح." });
      return;
    }
    if (!nextClean || nextClean.length < 4) {
      setPinChangeMsg({ ok: false, text: "أدخل رمزاً جديداً لا يقل عن 4 أحرف أو أرقام." });
      return;
    }
    if (nextClean !== confClean) {
      setPinChangeMsg({ ok: false, text: "تأكيد الرمز الجديد غير متطابق." });
      return;
    }

    try {
      window.localStorage.setItem(ADMIN_CUSTOM_PIN_KEY, nextClean);
      window.localStorage.setItem(ADMIN_SAVED_PIN_KEY, nextClean);
      window.localStorage.setItem(ADMIN_REMEMBER_KEY, "1");
      window.localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ok: true }));
      window.sessionStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ok: true }));
    } catch {}

    setCurrentPinInput("");
    setNewPinInput("");
    setConfirmPinInput("");
    setPinChangeMsg({ ok: true, text: "تم تغيير رمز دخول الإدارة وحفظه بنجاح." });
  }

  function handleResetDefaultAdminPin() {
    try {
      window.localStorage.removeItem(ADMIN_CUSTOM_PIN_KEY);
      if (DEFAULT_ADMIN_PIN) {
        window.localStorage.setItem(ADMIN_SAVED_PIN_KEY, DEFAULT_ADMIN_PIN);
      } else {
        window.localStorage.removeItem(ADMIN_SAVED_PIN_KEY);
      }
    } catch {}
    setCurrentPinInput("");
    setNewPinInput("");
    setConfirmPinInput("");
    setPinChangeMsg({ ok: true, text: "تمت استعادة الرمز الافتراضي للإدارة." });
  }

  async function testNtfy() {
    setNote("");
    try {
      await sendNtfy({
        title: "اختبار تنبيهات الأكاديمية",
        message: `اختبار مباشر من لوحة الإدارة — ${SITE_URL}`,
      });
      setNote("تم إرسال تنبيه الاختبار بنجاح");
    } catch {
      setNote("تعذر إرسال تنبيه الاختبار. تحقق من /api/ntfy.");
    }
  }

  return (
    <>
      <PageHead
        title="لوحة الإدارة"
        sub="إدارة اللاعبين والمدربين، رفع المنشورات المهمة، صور الأكاديمية، وأفضل لاعب."
        aside={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="hud-btn transition hover:border-white/25"
              onClick={() => {
                stats.reload();
                players.reload();
                loadGalleryItems();
                setNewsList(readStoredAnnouncements());
                setCoaches(readCoaches());
                setExtraPlayers(readExtraPlayers());
                setDeletedPlayerKeys(readDeletedPlayerKeys());
                setBestPlayer(readBestPlayer());
              }}
            >
              <RefreshCw className="h-4 w-4" />
              <span>تحديث البيانات</span>
            </button>
            <button type="button" className="hud-btn transition hover:border-white/25" data-tone="bad" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span>خروج من الإدارة</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="اللاعبون" value={visiblePlayers.length} tone="sig" />
        <Stat label="المدربون" value={coaches.length} tone="ok" />
        <Stat label="المنشورات" value={newsList.length} tone="wait" />
        <Stat label="المعرض" value={galleryList.length} />
        <Stat label="أفضل لاعب" value={bestPlayer ? 1 : 0} tone="ok" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        
      <Panel
        title="إدارة البث المباشر للماتشات (LIVE)"
        aside={
          <Chip tone={liveActive ? "bad" : "wait"} live={liveActive}>
            {liveActive ? "البث مفتوح للزوار" : "البث متوقف"}
          </Chip>
        }
        className="mb-5 border-red-500/35"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <label className="hud-dim text-xs">عنوان الماتش</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              placeholder="مثال: مباراة ودية تحت 16"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">الفرق المتنافسة</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveTeams}
              onChange={(e) => setLiveTeams(e.target.value)}
              placeholder="مثال: أكاديمية المدينة × أحد"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">النتيجة الحالية</label>
            <input
              className="hud-input hud-num"
              value={liveScore}
              onChange={(e) => setLiveScore(e.target.value)}
              placeholder="0 - 0"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">حالة الشوط / الوقت</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveStatusLabel}
              onChange={(e) => setLiveStatusLabel(e.target.value)}
              placeholder="مباشر / الشوط الأول"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="hud-dim text-xs">رابط البث المباشر (YouTube / فيديو مباشر / رابط خارجي)</label>
            <input
              className="hud-input transition focus:border-white/30"
              dir="ltr"
              value={liveStreamUrl}
              onChange={(e) => setLiveStreamUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ملاحظات أو تنويهات للجمهور</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveNotes}
              onChange={(e) => setLiveNotes(e.target.value)}
              placeholder="مثال: انطلاق صافرة الشوط الثاني"
            />
          </div>
        </div>


        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="hud-dim text-xs ml-1">تحديث سريع للحالة:</span>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("الشوط الأول");
              setLiveNotes("انطلاق صافرة الشوط الأول");
              saveLiveMatch(true, "score");
            }}
          >
            <span>الشوط الأول</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("استراحة بين الشوطين");
              setLiveNotes("استراحة بين الشوطين — مراجعة التعليمات الفنية");
              saveLiveMatch(true, "score");
            }}
          >
            <span>استراحة بين الشوطين</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("الشوط الثاني");
              setLiveNotes("انطلاق صافرة الشوط الثاني");
              saveLiveMatch(true, "score");
            }}
          >
            <span>الشوط الثاني</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveNotes("⚽ هدف! تم تسجيل هدف وتحديث النتيجة");
              saveLiveMatch(true, "score");
            }}
          >
            <span>تنويه هدف</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("انتهت المباراة");
              setLiveNotes("صافرة النهاية — النتيجة النهائية للمباراة");
              saveLiveMatch(true, "score");
            }}
          >
            <span>نهاية الماتش</span>
          </button>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            className="hud-btn transition hover:border-white/25"
            data-solid=""
            disabled={liveSaving}
            onClick={() => saveLiveMatch(true, "start")}
          >
            <span>{liveActive ? "تحديث إعدادات اللايف" : "فتح اللايف الآن"}</span>
          </button>

          <button
            type="button"
            className="hud-btn transition hover:border-white/25"
            disabled={liveSaving}
            onClick={() => saveLiveMatch(true, "score")}
          >
            <span>تحديث النتيجة فقط</span>
          </button>

          {liveActive && (
            <button
              type="button"
              className="hud-btn border-red-500/50 text-red-300"
              disabled={liveSaving}
              onClick={() => saveLiveMatch(false, "stop")}
            >
              <span>إيقاف اللايف</span>
            </button>
          )}

          {liveFeedback && (
            <span className="text-xs font-semibold text-emerald-300">{liveFeedback}</span>
          )}
        </div>
      </Panel>


      <Panel
          title="قائمة المدربين"
          aside={
            <Chip tone="sig">
              <Users className="h-3.5 w-3.5" />
              <span>{coaches.length} مدرب</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddCoach} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                className="hud-input text-sm"
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                placeholder="اسم المدرب"
                aria-label="اسم المدرب"
              />
              <input
                className="hud-input text-sm"
                value={coachRole}
                onChange={(e) => setCoachRole(e.target.value)}
                placeholder="التخصص / الفئة"
                aria-label="تخصص المدرب"
              />
              <input
                className="hud-input hud-num text-sm uppercase"
                value={coachCode}
                onChange={(e) => setCoachCode(e.target.value)}
                placeholder="كود (اختياري)"
                aria-label="كود المدرب"
              />
            </div>

            <div className="flex flex-col items-start gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>إضافة مدرب</span>
              </button>
              {coachMsg && <span className="text-xs font-semibold text-emerald-400">{coachMsg}</span>}
            </div>
          </form>

          <div className="mt-4 max-h-64 overflow-y-auto border-t border-white/10 pt-3">
            {coaches.length > 0 ? (
              coaches.map((c) => (
                <div key={c.id} className="hud-row gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-white">{c.name}</div>
                    <div className="hud-dim text-xs">
                      {c.role}
                      {c.code ? ` • ${c.code}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hud-btn shrink-0 px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeleteCoach(c.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">لم تتم إضافة مدربين بعد.</p>
            )}
          </div>
        </Panel>

        <Panel
          title="دليل اللاعبين وإضافة وحذف اللاعبين"
          aside={<Chip tone="ok">{filteredPlayers.length} لاعب</Chip>}
        >
          <div className="mb-3">
            <label htmlFor="admin-player-search" className="sr-only">
              بحث عن لاعب
            </label>
            <div className="relative flex items-center">
              <Search className="hud-dim pointer-events-none absolute start-3 h-4 w-4" />
              <input
                id="admin-player-search"
                className="hud-input ps-9 text-sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ابحث بالاسم أو الكود أو المركز..."
              />
            </div>
          </div>

          <form onSubmit={handleAddPlayer} className="mb-3 grid gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                className="hud-input text-sm"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="اسم اللاعب"
                aria-label="اسم اللاعب الجديد"
              />
              <input
                className="hud-input text-sm"
                value={newPlayerPos}
                onChange={(e) => setNewPlayerPos(e.target.value)}
                placeholder="المركز"
                aria-label="مركز اللاعب الجديد"
              />
              <input
                className="hud-input hud-num text-sm uppercase"
                value={newPlayerCode}
                onChange={(e) => setNewPlayerCode(e.target.value)}
                placeholder="كود (اختياري)"
                aria-label="كود اللاعب الجديد"
              />
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>إضافة لاعب</span>
              </button>
              {playerMsg && <span className="text-xs font-semibold text-emerald-400">{playerMsg}</span>}
            </div>
          </form>

          <div className="max-h-64 overflow-y-auto">
            {filteredPlayers.map((p, idx) => (
              <div key={`${p.id}-${idx}`} className="hud-row gap-2">
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold text-white">{p.name}</div>
                  <div className="hud-dim text-xs">
                    {p.position} • <span className="hud-num">{p.code}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.code && <CopyButton text={p.code} label="الكود" small />}
                  {p.code && <CopyButton text={playerLink(p.code)} label="الرابط" small />}
                  <button
                    type="button"
                    className="hud-btn shrink-0 px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeletePlayer(p, idx)}
                    aria-label="حذف اللاعب"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
            {!players.loading && filteredPlayers.length === 0 && (
              <p className="hud-dim py-4 text-center text-xs">لا توجد نتائج مطابقة.</p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel
          title="رفع ومسح المنشورات المهمة للأكاديمية"
          aside={
            <Chip tone="sig">
              <Megaphone className="h-3.5 w-3.5" />
              <span>منشورات ({newsList.length})</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddNews} className="grid gap-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="news-title" className="hud-dim mb-1 block text-xs font-semibold">
                  عنوان المنشور المهم
                </label>
                <input
                  id="news-title"
                  className="hud-input text-sm"
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  placeholder="مثال: موعد بداية المعسكر"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="news-tag" className="hud-dim mb-1 block text-xs font-semibold">
                  التصنيف
                </label>
                <input
                  id="news-tag"
                  className="hud-input text-sm"
                  value={newsTag}
                  onChange={(e) => setNewsTag(e.target.value)}
                  placeholder="منشور مهم"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="news-date" className="hud-dim mb-1 block text-xs font-semibold">
                  التاريخ أو الموقع
                </label>
                <input
                  id="news-date"
                  className="hud-input text-sm"
                  value={newsDate}
                  onChange={(e) => setNewsDate(e.target.value)}
                  placeholder="المدينة المنورة • حي الروابي"
                  autoComplete="off"
                />
              </div>
            </div>

            <div>
              <label htmlFor="news-body" className="hud-dim mb-1 block text-xs font-semibold">
                نص المنشور
              </label>
              <textarea
                id="news-body"
                rows={3}
                className="hud-input text-sm"
                value={newsBody}
                onChange={(e) => setNewsBody(e.target.value)}
                placeholder="اكتب المنشور المهم هنا..."
              />
            </div>

            <div className="flex flex-col items-start gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>رفع المنشور</span>
              </button>
              {newsMsg && (
                <span role="status" className="text-xs font-semibold text-emerald-400">
                  {newsMsg}
                </span>
              )}
            </div>
          </form>

          <div className="mt-5 grid gap-2.5 border-t border-white/10 pt-4">
            {newsList.length > 0 ? (
              newsList.map((item) => (
                <div key={item.id} className="hud-row items-start gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">{item.title}</span>
                      <Chip tone="sig">{item.tag}</Chip>
                      {item.date && <span className="hud-dim hud-num text-xs">{item.date}</span>}
                    </div>
                    <p className="hud-dim mt-1 text-xs leading-relaxed">{item.body}</p>
                  </div>
                  <button
                    type="button"
                    className="hud-btn shrink-0"
                    data-tone="bad"
                    onClick={() => handleDeleteNews(item.id)}
                    aria-label="مسح المنشور"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>مسح</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">
                لا توجد منشورات حالياً. أي منشور ترفعه سيظهر هنا ومعه زر لمسحه.
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Panel
          title="صور الأكاديمية (المعرض)"
          aside={
            <Chip tone="sig">
              <Images className="h-3.5 w-3.5" />
              <span>{galleryList.length} صورة</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddGallery} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="hud-input text-sm"
                value={galTitle}
                onChange={(e) => setGalTitle(e.target.value)}
                placeholder="عنوان الصورة"
                aria-label="عنوان الصورة"
              />
              <input
                className="hud-input hud-num text-sm"
                value={galUrl}
                onChange={(e) => setGalUrl(e.target.value)}
                placeholder="رابط الصورة https://..."
                aria-label="رابط الصورة"
                dir="ltr"
              />
            </div>
            <input
              className="hud-input text-sm"
              value={galCaption}
              onChange={(e) => setGalCaption(e.target.value)}
              placeholder="وصف قصير للصورة (اختياري)"
              aria-label="وصف الصورة"
            />
            <div className="flex flex-col items-start gap-1.5">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>إضافة صورة للمعرض</span>
              </button>
              {galMsg && <span className="text-xs font-semibold text-emerald-400">{galMsg}</span>}
            </div>
          </form>

          <div className="mt-4 max-h-56 overflow-y-auto border-t border-white/10 pt-3">
            {galleryList.length > 0 ? (
              galleryList.map((g) => (
                <div key={g.id} className="hud-row gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold text-white">{g.title}</div>
                    <div className="hud-dim truncate text-xs" dir="ltr">
                      {g.url}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hud-btn shrink-0 px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeleteGallery(g)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">لا توجد صور في المعرض حالياً.</p>
            )}
          </div>
        </Panel>

        <Panel
          title="أفضل لاعب في الأكاديمية"
          aside={
            <Chip tone="ok">
              <Award className="h-3.5 w-3.5" />
              <span>BEST PLAYER</span>
            </Chip>
          }
        >
          <form onSubmit={handleSaveBestPlayer} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="hud-input text-sm"
                value={bpName}
                onChange={(e) => setBpName(e.target.value)}
                placeholder="اسم أفضل لاعب"
                aria-label="اسم أفضل لاعب"
              />
              <input
                className="hud-input text-sm"
                value={bpPosition}
                onChange={(e) => setBpPosition(e.target.value)}
                placeholder="المركز (مثال: مهاجم)"
                aria-label="مركز أفضل لاعب"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="hud-input hud-num text-sm uppercase"
                value={bpCode}
                onChange={(e) => setBpCode(e.target.value)}
                placeholder="كود اللاعب (مثال: SMA-2001)"
                aria-label="كود أفضل لاعب"
              />
              <input
                className="hud-input text-sm"
                value={bpNote}
                onChange={(e) => setBpNote(e.target.value)}
                placeholder="سبب التكريم أو الأداء المميز"
                aria-label="ملاحظة أفضل لاعب"
              />
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                  <Award className="h-4 w-4" />
                  <span>حفظ أفضل لاعب</span>
                </button>
                {bestPlayer && (
                  <button type="button" className="hud-btn w-fit shrink-0" data-tone="bad" onClick={handleClearBestPlayer}>
                    <Trash2 className="h-4 w-4" />
                    <span>مسح</span>
                  </button>
                )}
              </div>
              {bpMsg && <span className="text-xs font-semibold text-emerald-400">{bpMsg}</span>}
            </div>
          </form>

          {bestPlayer && (
            <div className="mt-4 rounded-xl border border-emerald-500/30 bg-black/45 p-3.5">
              <div className="font-bold text-white">{bestPlayer.name}</div>
              <div className="hud-dim text-xs">
                {bestPlayer.position || "لاعب الأكاديمية"}
                {bestPlayer.code ? ` • ${bestPlayer.code}` : ""}
              </div>
              {bestPlayer.note && <p className="hud-dim mt-1 text-xs">{bestPlayer.note}</p>}
            </div>
          )}
        </Panel>
      </div>


      <div className="mt-6">
        <Panel
          title="تغيير رمز / باسورد دخول الإدارة"
          aside={
            <Chip tone="wait">
              <KeyRound className="h-3.5 w-3.5" />
              <span>ADMIN SECURITY</span>
            </Chip>
          }
        >
          <form onSubmit={handleChangeAdminPin} className="grid gap-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="current-admin-pin" className="hud-dim mb-1 block text-xs font-semibold">
                  الرمز الحالي
                </label>
                <input
                  id="current-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value)}
                  placeholder="الرمز الحالي"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="new-admin-pin" className="hud-dim mb-1 block text-xs font-semibold">
                  الرمز الجديد
                </label>
                <input
                  id="new-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  placeholder="4 أحرف/أرقام على الأقل"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="confirm-admin-pin" className="hud-dim mb-1 block text-xs font-semibold">
                  تأكيد الرمز الجديد
                </label>
                <input
                  id="confirm-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  placeholder="أعد كتابة الرمز الجديد"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <KeyRound className="h-4 w-4" />
                <span>حفظ الرمز الجديد</span>
              </button>
              <button
                type="button"
                className="hud-btn w-fit shrink-0"
                onClick={handleResetDefaultAdminPin}
              >
                <span>استعادة الرمز الافتراضي</span>
              </button>
            </div>

            {pinChangeMsg && (
              <p
                role="status"
                className={
                  pinChangeMsg.ok
                    ? "text-xs font-semibold text-emerald-400"
                    : "text-xs font-semibold text-red-400"
                }
              >
                {pinChangeMsg.text}
              </p>
            )}
          </form>
        </Panel>
      </div>

      <div className="mt-6"><CallupsStudio compact /></div>
      <div className="mt-6">
        <Panel
          title="حالة الواجهات والتنبيهات"
          aside={<Chip tone="sig">Push: {perm}</Chip>}
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {stats.data.health.map((h) => (
              <div key={h.path} className="hud-row">
                <span className="hud-num text-xs text-zinc-200" dir="ltr">
                  {h.path}
                </span>
                <Chip tone={h.ok ? "ok" : "bad"}>{h.ok ? "متصل" : "خطأ"}</Chip>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="hud-btn w-fit" data-tone="wait" onClick={testNtfy}>
              <BellRing className="h-4 w-4" />
              <span>اختبار ntfy</span>
            </button>
            {note && (
              <span className="hud-dim text-xs" role="status">
                {note}
              </span>
            )}
          </div>
        </Panel>
      </div>
    </>
  );
}


export default function AdminPage() {
  const [authorized, setAuthorized] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [rememberAdmin, setRememberAdmin] = useState(true);
  const [checking, setChecking] = useState(false);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    try {
      const remFlag = window.localStorage.getItem(ADMIN_REMEMBER_KEY);
      const savedPin = window.localStorage.getItem(ADMIN_SAVED_PIN_KEY) || "";
      const localAuth = window.localStorage.getItem(ADMIN_AUTH_KEY);
      const sessionAuth = window.sessionStorage.getItem(ADMIN_AUTH_KEY);
      if (remFlag === "0") {
        setRememberAdmin(false);
      } else {
        setRememberAdmin(true);
        if (savedPin) setPinInput(savedPin);
      }
      const checkAuth = (raw: string | null) => {
        if (!raw) return false;
        try { return Boolean((JSON.parse(raw) as { ok?: boolean })?.ok); } catch { return false; }
      };
      if (checkAuth(sessionAuth) || (remFlag !== "0" && checkAuth(localAuth))) {
        setAuthorized(true);
      }
    } catch {}
  }, []);

  async function handleAdminLogin(e: FormEvent) {
    e.preventDefault();
    const cleaned = pinInput.trim().toUpperCase();
    if (!cleaned) {
      setAuthError("أدخل رمز دخول الإدارة أولاً.");
      return;
    }

    setChecking(true);
    setAuthError("");

    try {
      let matched = false;
      try {
        const res = await fetch("/api/admins", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list = Array.isArray(data?.admins) ? data.admins : Array.isArray(data) ? data : [];
          matched = list.some(
            (row: any) =>
              String(row?.access_code ?? row?.accessCode ?? row?.code ?? row?.pin ?? "")
                .trim()
                .toUpperCase() === cleaned
          );
        }
      } catch {}

      const activePin = getActiveAdminPin();
      if (!matched && activePin && cleaned === activePin) {
        matched = true;
      }

      if (!matched) {
        setAuthError("رمز دخول الإدارة غير صحيح.");
        setChecking(false);
        return;
      }

      try {
        window.sessionStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ok: true }));
        if (rememberAdmin) {
          window.localStorage.setItem(ADMIN_REMEMBER_KEY, "1");
          window.localStorage.setItem(ADMIN_AUTH_KEY, JSON.stringify({ ok: true }));
          window.localStorage.setItem(ADMIN_SAVED_PIN_KEY, cleaned);
        } else {
          window.localStorage.setItem(ADMIN_REMEMBER_KEY, "0");
          window.localStorage.removeItem(ADMIN_AUTH_KEY);
          window.localStorage.removeItem(ADMIN_SAVED_PIN_KEY);
        }
      } catch {}

      setAuthorized(true);
    } finally {
      setChecking(false);
    }
  }

  function handleAdminLogout() {
    try {
      window.sessionStorage.removeItem(ADMIN_AUTH_KEY);
      window.localStorage.removeItem(ADMIN_AUTH_KEY);
      window.localStorage.removeItem(ADMIN_SAVED_PIN_KEY);
    } catch {}
    setAuthorized(false);
    setPinInput("");
  }

  if (!authorized) {
    return (
      <>
        <PageHead
          title="دخول الإدارة"
          sub="أدخل رمز الوصول الإداري لفتح لوحة التحكم ومتابعة حالة المنظومة واللاعبين."
        />

        <div className="mx-auto max-w-md">
          <Panel
            title="تسجيل دخول الإدارة"
            aside={
              <Chip tone="sig">
                <Lock className="h-3.5 w-3.5" />
                <span>ADMIN AUTH</span>
              </Chip>
            }
          >
            <form onSubmit={handleAdminLogin} className="grid gap-4">
              <div>
                <label htmlFor="admin-pin-input" className="hud-dim mb-1.5 block text-xs font-semibold">
                  رمز دخول الإدارة
                </label>
                <input
                  id="admin-pin-input"
                  type="password"
                  className="hud-input hud-num text-lg font-bold tracking-widest"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="أدخل رمز الإدارة"
                  autoComplete="off"
                />
              </div>

              {authError && (
                <p role="alert" className="text-xs font-semibold text-red-400">
                  {authError}
                </p>
              )}

              <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/35 px-3 py-2 text-xs font-semibold text-zinc-200">
                <span className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={rememberAdmin}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setRememberAdmin(checked);
                      try {
                        window.localStorage.setItem(ADMIN_REMEMBER_KEY, checked ? "1" : "0");
                        if (!checked) {
                          window.localStorage.removeItem(ADMIN_AUTH_KEY);
                          window.localStorage.removeItem(ADMIN_SAVED_PIN_KEY);
                        }
                      } catch {}
                    }}
                    className="h-4 w-4 accent-red-500"
                  />
                  <span>تذكرني وعدم طلب الرمز كل مرة</span>
                </span>
              </label>
              <button type="submit" className="hud-btn w-full justify-center" data-solid="" disabled={checking}>
                <ShieldCheck className="h-4 w-4" />
                <span>{checking ? "جارٍ التحقق..." : "دخول لوحة الإدارة"}</span>
              </button>
            </form>
          </Panel>
        </div>
      </>
    );
  }

  return <AdminDashboardContent onLogout={handleAdminLogout} />;
}
