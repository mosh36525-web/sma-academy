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
  { id: "coach-demo-1", name: "ظƒط§ط¨طھظ† ط£ط­ظ…ط¯ ط§ظ„ظ…ظ†طµظˆط±", role: "ط§ظ„ظ…ط¯ظٹط± ط§ظ„ظپظ†ظٹ ظ„ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©", code: "CH-101" },
  { id: "coach-demo-2", name: "ظƒط§ط¨طھظ† ظ…ط­ظ…ظˆط¯ ط§ظ„ط³ط§ظ„ظ…", role: "ظ…ط¯ط±ط¨ ط§ظ„ظ„ظٹط§ظ‚ط© ظˆط§ظ„ظ†ط§ط´ط¦ظٹظ†", code: "CH-102" },
  { id: "coach-demo-3", name: "ظƒط§ط¨طھظ† ظٹط§ط³ط± ط§ظ„ط­ط±ط¨ظٹ", role: "ظ…ط¯ط±ط¨ ط­ط±ط§ط³ ط§ظ„ظ…ط±ظ…ظ‰", code: "CH-103" },
];

const SAMPLE_PLAYERS: Player[] = [
  { id: "demo-pl-1", name: "ظپظ‡ط¯ ط§ظ„ط¹طھظٹط¨ظٹ", code: "SMA-301", position: "ظ…ظ‡ط§ط¬ظ…" },
  { id: "demo-pl-2", name: "ط³ط§ظ„ظ… ط§ظ„ظ‚ط­ط·ط§ظ†ظٹ", code: "SMA-302", position: "ظˆط³ط·" },
  { id: "demo-pl-3", name: "ط¹ط¨ط¯ط§ظ„ظ„ظ‡ ط§ظ„ط´ظ…ط±ظٹ", code: "SMA-303", position: "ظ…ط¯ط§ظپط¹" },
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


function AdminPlayerQuickFinder({ items }: { items: Player[] }) {
  const [searchTerm, setSearchTerm] = useState("");
  const [copiedKey, setCopiedKey] = useState("");

  const q = searchTerm.trim().toLowerCase();
  const matches = q
    ? items.filter((pl, idx) => {
        const rec = pl as unknown as Record<string, unknown>;
        const name = String(rec.name ?? rec.full_name ?? rec.player_name ?? "").toLowerCase();
        const pCode = String(rec.code ?? rec.access_code ?? rec.player_code ?? `idx-${idx}`).toLowerCase();
        return name.includes(q) || pCode.includes(q);
      })
    : [];

  async function copyInvite(pl: Player, idx: number) {
    const rec = pl as unknown as Record<string, unknown>;
    const rawCode = String(rec.code ?? rec.access_code ?? rec.player_code ?? "").trim().toUpperCase();
    const pName = String(rec.name ?? rec.full_name ?? rec.player_name ?? "ظ„ط§ط¹ط¨").trim();
    const origin = typeof window !== "undefined" ? window.location.origin : SITE_URL;
    const link = rawCode ? `${origin}/player?code=${encodeURIComponent(rawCode)}` : playerLink("");
    const topic = rawCode ? rawCode.toLowerCase() : "sma-academy";
    const text = [
      `ط£ظƒط§ط¯ظٹظ…ظٹط© SMA â€” ط¨ظٹط§ظ†ط§طھ ط¨ظˆط§ط¨ط© ط§ظ„ظ„ط§ط¹ط¨ (${pName})`,
      rawCode ? `ظƒظˆط¯ ط§ظ„ط¯ط®ظˆظ„: ${rawCode}` : "",
      `ط±ط§ط¨ط· ط§ظ„ط¨ظˆط§ط¨ط©: ${link}`,
      `ظ‚ظ†ط§ط© ntfy: ${topic}`,
    ]
      .filter(Boolean)
      .join("\n");

    try {
      await navigator.clipboard.writeText(text);
      const id = `${rawCode || pName}-${idx}`;
      setCopiedKey(id);
      setTimeout(() => setCopiedKey(""), 2500);
    } catch {}
  }

  return (
    <div className="mb-4 grid gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <input
          className="hud-input max-w-md transition focus:border-white/30"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          placeholder="ط¨ط­ط« ط³ط±ظٹط¹ ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„ظƒظˆط¯ ظˆظ†ط³ط® ط±ط³ط§ظ„ط© ط§ظ„ظ…ط´ط§ط±ظƒط©..."
        />
        <span className="hud-dim text-xs">
          ط¥ط¬ظ…ط§ظ„ظٹ ط§ظ„ظ…ط³ط¬ظ„ظٹظ†: <strong className="hud-num text-white">{items.length}</strong>
        </span>
      </div>

      {q && (
        <div className="grid gap-2">
          {matches.length === 0 ? (
            <div className="hud-dim text-xs">ظ„ط§ ظٹظˆط¬ط¯ ظ„ط§ط¹ط¨ ظ…ط·ط§ط¨ظ‚ ظ„ط¨ط­ط«ظƒ ط§ظ„ط­ط§ظ„ظٹ.</div>
          ) : (
            matches.slice(0, 10).map((pl, idx) => {
              const rec = pl as unknown as Record<string, unknown>;
              const rawCode = String(rec.code ?? rec.access_code ?? rec.player_code ?? "").trim().toUpperCase();
              const pName = String(rec.name ?? rec.full_name ?? rec.player_name ?? "ظ„ط§ط¹ط¨").trim();
              const id = `${rawCode || pName}-${idx}`;
              return (
                <div
                  key={id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-black/45 px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-bold text-white">{pName}</span>
                    {rawCode && (
                      <span className="hud-num mr-2 rounded bg-white/10 px-2 py-0.5 text-zinc-200">
                        {rawCode}
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    className="hud-btn h-7 px-2.5 text-xs transition hover:border-white/25"
                    onClick={() => copyInvite(pl, idx)}
                  >
                    <span>{copiedKey === id ? "طھظ… ط§ظ„ظ†ط³ط® âœ“" : "ظ†ط³ط® ط±ط³ط§ظ„ط© ط§ظ„ظ…ط´ط§ط±ظƒط©"}</span>
                  </button>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}

function AdminDashboardContent({ onLogout }: { onLogout: () => void }) {

  const [liveActive, setLiveActive] = useState(false);
  const [liveTitle, setLiveTitle] = useState("");
  const [liveTeams, setLiveTeams] = useState("");
  const [liveScore, setLiveScore] = useState("0 - 0");
  const [liveStatusLabel, setLiveStatusLabel] = useState("ظ…ط¨ط§ط´ط±");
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
          setLiveStatusLabel(String(cur.statusLabel ?? "ظ…ط¨ط§ط´ط±"));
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
          title: liveTitle.trim() || "ظ…ط¨ط§ط±ط§ط© ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط© ط§ظ„ظ…ط¨ط§ط´ط±ط©",
          teams: liveTeams.trim(),
          score: liveScore.trim() || "0 - 0",
          statusLabel: liveStatusLabel.trim() || "ظ…ط¨ط§ط´ط±",
          streamUrl: liveStreamUrl.trim(),
          notes: liveNotes.trim(),
        }),
        cache: "no-store",
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || json?.ok === false) {
        setLiveFeedback(json?.error || "طھط¹ط°ط± ط­ظپط¸ ط­ط§ظ„ط© ط§ظ„ظ„ط§ظٹظپ");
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
          ? "طھظ… ط¥ظٹظ‚ط§ظپ ط§ظ„ط¨ط« ط§ظ„ظ…ط¨ط§ط´ط± ظ„ظ„ط²ظˆط§ط±."
          : actionMode === "score"
            ? "طھظ… طھط­ط¯ظٹط« ط§ظ„ظ†طھظٹط¬ط© ظˆط­ط§ظ„ط© ط§ظ„ظ…ط§طھط´ ظپظˆط±ط§ظ‹."
            : "طھظ… ظپطھط­ ظˆطھط­ط¯ظٹط« ط§ظ„ط¨ط« ط§ظ„ظ…ط¨ط§ط´ط± ظ„ظ„ط²ظˆط§ط± ط¨ظ†ط¬ط§ط­."
      );
    } catch {
      setLiveFeedback("ط­ط¯ط« ط®ط·ط£ ط£ط«ظ†ط§ط، ط§ظ„ط§طھطµط§ظ„ ط¨ط®ط§ط¯ظ… ط§ظ„ظ„ط§ظٹظپ");
    } finally {
      setLiveSaving(false);
    }
  }

  const stats = useLive(loadAdminStats, EMPTY, 30000);
  const players = useLive(loadPlayers, [] as Player[], 60000);

  const [extraPlayers, setExtraPlayers] = useState<Player[]>(() => readExtraPlayers());
  const allAdminPlayers = [...extraPlayers, ...(players.data ?? [])];
  const [deletedPlayerKeys, setDeletedPlayerKeys] = useState<string[]>(() => readDeletedPlayerKeys());
  const [newPlayerName, setNewPlayerName] = useState("");
  const [newPlayerPos, setNewPlayerPos] = useState("ظˆط³ط·");
  const [newPlayerCode, setNewPlayerCode] = useState("");
  const [playerMsg, setPlayerMsg] = useState("");
  const [bulkPlayersText, setBulkPlayersText] = useState("");
  const [bulkBusy, setBulkBusy] = useState(false);

  const [q, setQ] = useState("");
  const [note, setNote] = useState("");
  const [perm, setPerm] = useState("â€”");

  const [coaches, setCoaches] = useState<CoachItem[]>(() => readCoaches());
  const [coachName, setCoachName] = useState("");
  const [coachRole, setCoachRole] = useState("ظ…ط¯ط±ط¨ ظپط±ظٹظ‚");
  const [coachCode, setCoachCode] = useState("");
  const [coachMsg, setCoachMsg] = useState("");

  const [newsList, setNewsList] = useState<AnnouncementItem[]>(() => readStoredAnnouncements());
  const [newsTitle, setNewsTitle] = useState("");
  const [newsTag, setNewsTag] = useState("ظ…ظ†ط´ظˆط± ظ…ظ‡ظ…");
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
            title: String(g?.title ?? g?.name ?? g?.caption ?? `طµظˆط±ط© ${idx + 1}`).trim(),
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
      setPlayerMsg("ط§ظƒطھط¨ ط§ط³ظ… ط§ظ„ظ„ط§ط¹ط¨ ط£ظˆظ„ط§ظ‹.");
      return;
    }
    const code = newPlayerCode.trim().toUpperCase() || `SMA-${Math.floor(400 + Math.random() * 599)}`;
    const position = newPlayerPos.trim() || "ظ„ط§ط¹ط¨";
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
    setPlayerMsg(`طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ظ„ط§ط¹ط¨: ${name}`);
  }

            <div className="mt-4 rounded-2xl border border-white/10 bg-black/35 p-3.5">
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold text-white">ط¥ط¶ط§ظپط© ط¬ظ…ط§ط¹ظٹط© ط³ط±ظٹط¹ط© + طھطµط¯ظٹط± ط§ظ„ط£ظƒظˆط§ط¯</span>
                <button
                  type="button"
                  className="hud-btn h-7 px-2.5 text-xs"
                  onClick={exportPlayersCsv}
                >
                  <span>طھطµط¯ظٹط± CSV</span>
                </button>
              </div>
              <textarea
                className="hud-input min-h-[84px] text-xs leading-relaxed"
                value={bulkPlayersText}
                onChange={(e) => setBulkPlayersText(e.target.value)}
                placeholder={"ظ…ط«ط§ظ„ (ظƒظ„ ظ„ط§ط¹ط¨ ظپظٹ ط³ط·ط±):\nط£ط­ظ…ط¯ ط­ط³ظ† - ط±ظ‚ظ… 7 - 15 ط³ظ†ط© - ط¬ظ†ط§ط­\nظƒط±ظٹظ… ظ…ط­ظ…ظˆط¯ - ط±ظ‚ظ… 10 - 16 ط³ظ†ط© - ظˆط³ط·"}
              />
              <button
                type="button"
                className="hud-btn mt-2 h-8 px-3 text-xs"
                data-solid=""
                disabled={bulkBusy}
                onClick={handleBulkAddPlayers}
              >
                <span>{bulkBusy ? "ط¬ط§ط±ظچ ط§ظ„ط¥ط¶ط§ظپط©..." : "ط¥ط¶ط§ظپط© ط§ظ„ظ‚ط§ط¦ظ…ط© ظˆطھظˆظ„ظٹط¯ ط§ظ„ط£ظƒظˆط§ط¯"}</span>
              </button>
            </div>



  function exportPlayersCsv() {
    const rows = visiblePlayers.map((pl) => {
      const link = pl.code ? playerLink(pl.code) : "";
      return [pl.name || "", pl.code || "", pl.position || "", link];
    });
    const header = ["ط§ظ„ط§ط³ظ…", "ظƒظˆط¯ ط§ظ„ظ„ط§ط¹ط¨", "ط§ظ„ظ…ط±ظƒط² / ط§ظ„ط¨ظٹط§ظ†ط§طھ", "ط±ط§ط¨ط· ط¨ظˆط§ط¨ط© ط§ظ„ظ„ط§ط¹ط¨"];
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
    setPlayerMsg(`طھظ… طھطµط¯ظٹط± ${visiblePlayers.length} ظ„ط§ط¹ط¨ ط¨طµظٹط؛ط© CSV.`);
  }

  async function handleBulkAddPlayers() {
    const lines = bulkPlayersText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) {
      setPlayerMsg("ط§ظ„طµظ‚ ط£ط³ظ…ط§ط، ط§ظ„ظ„ط§ط¹ط¨ظٹظ† ط£ظˆظ„ط§ظ‹ (ظ„ط§ط¹ط¨ ظˆط§ط­ط¯ ظپظٹ ظƒظ„ ط³ط·ط±).");
      return;
    }

    setBulkBusy(true);
    const createdList: Player[] = [];
    const usedCodes = new Set(visiblePlayers.map((pl) => String(pl.code || "").toUpperCase()));

    for (let i = 0; i < lines.length; i++) {
      const parts = lines[i].split(/[|طŒ,-]+/).map((s) => s.trim()).filter(Boolean);
      const name = parts[0] || "";
      if (!name) continue;
      const meta = parts.slice(1).join(" â€¢ ");
      const position = meta || "ظ„ط§ط¹ط¨";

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
      setPlayerMsg(`طھظ…طھ ط¥ط¶ط§ظپط© ${createdList.length} ظ„ط§ط¹ط¨ ظˆطھظˆظ„ظٹط¯ ط£ظƒظˆط§ط¯ظ‡ظ… ط¨ظ†ط¬ط§ط­.`);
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
    setPlayerMsg(`طھظ… ط­ط°ظپ ط§ظ„ظ„ط§ط¹ط¨: ${player.name}`);
  }

  function handleAddCoach(e: FormEvent) {
    e.preventDefault();
    const name = coachName.trim();
    if (!name) {
      setCoachMsg("ط£ط¯ط®ظ„ ط§ط³ظ… ط§ظ„ظ…ط¯ط±ط¨ ط£ظˆظ„ط§ظ‹.");
      return;
    }
    const item: CoachItem = {
      id: `coach-${Date.now()}`,
      name,
      role: coachRole.trim() || "ظ…ط¯ط±ط¨ ظپط±ظٹظ‚",
      code: coachCode.trim().toUpperCase() || undefined,
    };
    const updated = [item, ...coaches];
    setCoaches(updated);
    writeCoaches(updated);
    setCoachName("");
    setCoachCode("");
    setCoachMsg("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„ظ…ط¯ط±ط¨ ط¥ظ„ظ‰ ط§ظ„ظ‚ط§ط¦ظ…ط©.");
  }

  function handleDeleteCoach(id: string) {
    const updated = coaches.filter((c) => c.id !== id);
    setCoaches(updated);
    writeCoaches(updated);
    setCoachMsg("طھظ… ط­ط°ظپ ط§ظ„ظ…ط¯ط±ط¨ ظ…ظ† ط§ظ„ظ‚ط§ط¦ظ…ط©.");
  }

  function handleAddNews(e: FormEvent) {
    e.preventDefault();
    const title = newsTitle.trim();
    const body = newsBody.trim();
    if (!title || !body) {
      setNewsMsg("ظٹط±ط¬ظ‰ ظƒطھط§ط¨ط© ط¹ظ†ظˆط§ظ† ط§ظ„ظ…ظ†ط´ظˆط± ظˆظ†طµ ط§ظ„ظ…ظ†ط´ظˆط±.");
      return;
    }
    const newItem: AnnouncementItem = {
      id: `news-${Date.now()}`,
      title,
      body,
      tag: newsTag.trim() || "ظ…ظ†ط´ظˆط± ظ…ظ‡ظ…",
      date: newsDate.trim() || "ط§ظ„ظ…ط¯ظٹظ†ط© ط§ظ„ظ…ظ†ظˆط±ط©",
    };
    const updated = [newItem, ...newsList];
    setNewsList(updated);
    writeStoredAnnouncements(updated);
    setNewsTitle("");
    setNewsDate("");
    setNewsBody("");
    setNewsMsg("طھظ… ط±ظپط¹ ط§ظ„ظ…ظ†ط´ظˆط± ط§ظ„ظ…ظ‡ظ… ظˆظ†ط´ط±ظ‡ ظپظٹ ط§ظ„طµظپط­ط© ط§ظ„ط±ط¦ظٹط³ظٹط©.");
  }

  function handleDeleteNews(id: string) {
    const updated = newsList.filter((item) => item.id !== id);
    setNewsList(updated);
    writeStoredAnnouncements(updated);
    setNewsMsg("طھظ… ظ…ط³ط­ ط§ظ„ظ…ظ†ط´ظˆط±.");
  }

  async function handleAddGallery(e: FormEvent) {
    e.preventDefault();
    const url = galUrl.trim();
    if (!url) {
      setGalMsg("ظٹط±ط¬ظ‰ ط¥ط¯ط®ط§ظ„ ط±ط§ط¨ط· ط§ظ„طµظˆط±ط©.");
      return;
    }
    const title = galTitle.trim() || "طµظˆط±ط© ظ…ظ† ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©";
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
        setGalMsg("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„طµظˆط±ط© ط¥ظ„ظ‰ ظ…ط¹ط±ط¶ ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©.");
        await loadGalleryItems();
        stats.reload();
        return;
      }
    } catch {}
    setGalleryList((prev) => [{ id: `gal-${Date.now()}`, title, url, caption }, ...prev]);
    setGalTitle("");
    setGalUrl("");
    setGalCaption("");
    setGalMsg("طھظ…طھ ط¥ط¶ط§ظپط© ط§ظ„طµظˆط±ط© ظ„ظ„ظ…ط¹ط±ط¶.");
  }

  async function handleDeleteGallery(item: GalleryAdminItem) {
    try {
      await fetch(`/api/gallery?id=${encodeURIComponent(item.id)}`, { method: "DELETE" });
    } catch {}
    setGalleryList((prev) => prev.filter((g) => g.id !== item.id));
    stats.reload();
    setGalMsg("طھظ… ط­ط°ظپ ط§ظ„طµظˆط±ط© ظ…ظ† ط§ظ„ظ…ط¹ط±ط¶.");
  }

  function handleSaveBestPlayer(e: FormEvent) {
    e.preventDefault();
    const name = bpName.trim();
    if (!name) {
      writeBestPlayer(null);
      setBestPlayer(null);
      setBpMsg("طھظ…طھ ط¥ط²ط§ظ„ط© ط£ظپط¶ظ„ ظ„ط§ط¹ط¨.");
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
    setBpMsg("طھظ… ط­ظپط¸ ط£ظپط¶ظ„ ظ„ط§ط¹ط¨ ظˆط¹ط±ط¶ظ‡ ظپظٹ ط§ظ„طµظپط­ط© ط§ظ„ط±ط¦ظٹط³ظٹط©.");
  }

  function handleClearBestPlayer() {
    writeBestPlayer(null);
    setBestPlayer(null);
    setBpName("");
    setBpPosition("");
    setBpCode("");
    setBpNote("");
    setBpMsg("طھظ… ظ…ط³ط­ ط¨ظٹط§ظ†ط§طھ ط£ظپط¶ظ„ ظ„ط§ط¹ط¨.");
  }


  function handleChangeAdminPin(e: FormEvent) {
    e.preventDefault();
    setPinChangeMsg(null);
    const activePin = getActiveAdminPin();
    const curClean = currentPinInput.trim().toUpperCase();
    const nextClean = newPinInput.trim().toUpperCase();
    const confClean = confirmPinInput.trim().toUpperCase();

    if (activePin && curClean !== activePin) {
      setPinChangeMsg({ ok: false, text: "ط§ظ„ط±ظ…ط² ط§ظ„ط­ط§ظ„ظٹ ط؛ظٹط± طµط­ظٹط­." });
      return;
    }
    if (!nextClean || nextClean.length < 4) {
      setPinChangeMsg({ ok: false, text: "ط£ط¯ط®ظ„ ط±ظ…ط²ط§ظ‹ ط¬ط¯ظٹط¯ط§ظ‹ ظ„ط§ ظٹظ‚ظ„ ط¹ظ† 4 ط£ط­ط±ظپ ط£ظˆ ط£ط±ظ‚ط§ظ…." });
      return;
    }
    if (nextClean !== confClean) {
      setPinChangeMsg({ ok: false, text: "طھط£ظƒظٹط¯ ط§ظ„ط±ظ…ط² ط§ظ„ط¬ط¯ظٹط¯ ط؛ظٹط± ظ…طھط·ط§ط¨ظ‚." });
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
    setPinChangeMsg({ ok: true, text: "طھظ… طھط؛ظٹظٹط± ط±ظ…ط² ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط© ظˆط­ظپط¸ظ‡ ط¨ظ†ط¬ط§ط­." });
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
    setPinChangeMsg({ ok: true, text: "طھظ…طھ ط§ط³طھط¹ط§ط¯ط© ط§ظ„ط±ظ…ط² ط§ظ„ط§ظپطھط±ط§ط¶ظٹ ظ„ظ„ط¥ط¯ط§ط±ط©." });
  }

  async function testNtfy() {
    setNote("");
    try {
      await sendNtfy({
        title: "ط§ط®طھط¨ط§ط± طھظ†ط¨ظٹظ‡ط§طھ ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©",
        message: `ط§ط®طھط¨ط§ط± ظ…ط¨ط§ط´ط± ظ…ظ† ظ„ظˆط­ط© ط§ظ„ط¥ط¯ط§ط±ط© â€” ${SITE_URL}`,
      });
      setNote("طھظ… ط¥ط±ط³ط§ظ„ طھظ†ط¨ظٹظ‡ ط§ظ„ط§ط®طھط¨ط§ط± ط¨ظ†ط¬ط§ط­");
    } catch {
      setNote("طھط¹ط°ط± ط¥ط±ط³ط§ظ„ طھظ†ط¨ظٹظ‡ ط§ظ„ط§ط®طھط¨ط§ط±. طھط­ظ‚ظ‚ ظ…ظ† /api/ntfy.");
    }
  }

  return (
    <>
      <PageHead
        title="ظ„ظˆط­ط© ط§ظ„ط¥ط¯ط§ط±ط©"
        sub="ط¥ط¯ط§ط±ط© ط§ظ„ظ„ط§ط¹ط¨ظٹظ† ظˆط§ظ„ظ…ط¯ط±ط¨ظٹظ†طŒ ط±ظپط¹ ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ظ…ظ‡ظ…ط©طŒ طµظˆط± ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©طŒ ظˆط£ظپط¶ظ„ ظ„ط§ط¹ط¨."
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
              <span>طھط­ط¯ظٹط« ط§ظ„ط¨ظٹط§ظ†ط§طھ</span>
            </button>
            <button type="button" className="hud-btn transition hover:border-white/25" data-tone="bad" onClick={onLogout}>
              <LogOut className="h-4 w-4" />
              <span>ط®ط±ظˆط¬ ظ…ظ† ط§ظ„ط¥ط¯ط§ط±ط©</span>
            </button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <Stat label="ط§ظ„ظ„ط§ط¹ط¨ظˆظ†" value={visiblePlayers.length} tone="sig" />
        <Stat label="ط§ظ„ظ…ط¯ط±ط¨ظˆظ†" value={coaches.length} tone="ok" />
        <Stat label="ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ" value={newsList.length} tone="wait" />
        <Stat label="ط§ظ„ظ…ط¹ط±ط¶" value={galleryList.length} />
        <Stat label="ط£ظپط¶ظ„ ظ„ط§ط¹ط¨" value={bestPlayer ? 1 : 0} tone="ok" />
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        
      <Panel
        title="ط¥ط¯ط§ط±ط© ط§ظ„ط¨ط« ط§ظ„ظ…ط¨ط§ط´ط± ظ„ظ„ظ…ط§طھط´ط§طھ (LIVE)"
        aside={
          <Chip tone={liveActive ? "bad" : "wait"} live={liveActive}>
            {liveActive ? "ط§ظ„ط¨ط« ظ…ظپطھظˆط­ ظ„ظ„ط²ظˆط§ط±" : "ط§ظ„ط¨ط« ظ…طھظˆظ‚ظپ"}
          </Chip>
        }
        className="mb-5 border-red-500/35"
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ط¹ظ†ظˆط§ظ† ط§ظ„ظ…ط§طھط´</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveTitle}
              onChange={(e) => setLiveTitle(e.target.value)}
              placeholder="ظ…ط«ط§ظ„: ظ…ط¨ط§ط±ط§ط© ظˆط¯ظٹط© طھط­طھ 16"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ط§ظ„ظپط±ظ‚ ط§ظ„ظ…طھظ†ط§ظپط³ط©</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveTeams}
              onChange={(e) => setLiveTeams(e.target.value)}
              placeholder="ظ…ط«ط§ظ„: ط£ظƒط§ط¯ظٹظ…ظٹط© ط§ظ„ظ…ط¯ظٹظ†ط© أ— ط£ط­ط¯"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ط§ظ„ظ†طھظٹط¬ط© ط§ظ„ط­ط§ظ„ظٹط©</label>
            <input
              className="hud-input hud-num"
              value={liveScore}
              onChange={(e) => setLiveScore(e.target.value)}
              placeholder="0 - 0"
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ط­ط§ظ„ط© ط§ظ„ط´ظˆط· / ط§ظ„ظˆظ‚طھ</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveStatusLabel}
              onChange={(e) => setLiveStatusLabel(e.target.value)}
              placeholder="ظ…ط¨ط§ط´ط± / ط§ظ„ط´ظˆط· ط§ظ„ط£ظˆظ„"
            />
          </div>
        </div>

        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ط±ط§ط¨ط· ط§ظ„ط¨ط« ط§ظ„ظ…ط¨ط§ط´ط± (YouTube / ظپظٹط¯ظٹظˆ ظ…ط¨ط§ط´ط± / ط±ط§ط¨ط· ط®ط§ط±ط¬ظٹ)</label>
            <input
              className="hud-input transition focus:border-white/30"
              dir="ltr"
              value={liveStreamUrl}
              onChange={(e) => setLiveStreamUrl(e.target.value)}
              placeholder="https://..."
            />
          </div>
          <div className="grid gap-1">
            <label className="hud-dim text-xs">ظ…ظ„ط§ط­ط¸ط§طھ ط£ظˆ طھظ†ظˆظٹظ‡ط§طھ ظ„ظ„ط¬ظ…ظ‡ظˆط±</label>
            <input
              className="hud-input transition focus:border-white/30"
              value={liveNotes}
              onChange={(e) => setLiveNotes(e.target.value)}
              placeholder="ظ…ط«ط§ظ„: ط§ظ†ط·ظ„ط§ظ‚ طµط§ظپط±ط© ط§ظ„ط´ظˆط· ط§ظ„ط«ط§ظ†ظٹ"
            />
          </div>
        </div>


        <div className="mt-3 flex flex-wrap items-center gap-1.5">
          <span className="hud-dim text-xs ml-1">طھط­ط¯ظٹط« ط³ط±ظٹط¹ ظ„ظ„ط­ط§ظ„ط©:</span>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("ط§ظ„ط´ظˆط· ط§ظ„ط£ظˆظ„");
              setLiveNotes("ط§ظ†ط·ظ„ط§ظ‚ طµط§ظپط±ط© ط§ظ„ط´ظˆط· ط§ظ„ط£ظˆظ„");
              saveLiveMatch(true, "score");
            }}
          >
            <span>ط§ظ„ط´ظˆط· ط§ظ„ط£ظˆظ„</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("ط§ط³طھط±ط§ط­ط© ط¨ظٹظ† ط§ظ„ط´ظˆط·ظٹظ†");
              setLiveNotes("ط§ط³طھط±ط§ط­ط© ط¨ظٹظ† ط§ظ„ط´ظˆط·ظٹظ† â€” ظ…ط±ط§ط¬ط¹ط© ط§ظ„طھط¹ظ„ظٹظ…ط§طھ ط§ظ„ظپظ†ظٹط©");
              saveLiveMatch(true, "score");
            }}
          >
            <span>ط§ط³طھط±ط§ط­ط© ط¨ظٹظ† ط§ظ„ط´ظˆط·ظٹظ†</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("ط§ظ„ط´ظˆط· ط§ظ„ط«ط§ظ†ظٹ");
              setLiveNotes("ط§ظ†ط·ظ„ط§ظ‚ طµط§ظپط±ط© ط§ظ„ط´ظˆط· ط§ظ„ط«ط§ظ†ظٹ");
              saveLiveMatch(true, "score");
            }}
          >
            <span>ط§ظ„ط´ظˆط· ط§ظ„ط«ط§ظ†ظٹ</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveNotes("âڑ½ ظ‡ط¯ظپ! طھظ… طھط³ط¬ظٹظ„ ظ‡ط¯ظپ ظˆطھط­ط¯ظٹط« ط§ظ„ظ†طھظٹط¬ط©");
              saveLiveMatch(true, "score");
            }}
          >
            <span>طھظ†ظˆظٹظ‡ ظ‡ط¯ظپ</span>
          </button>
          <button
            type="button"
            className="hud-btn h-7 px-2.5 text-xs"
            disabled={liveSaving}
            onClick={() => {
              setLiveStatusLabel("ط§ظ†طھظ‡طھ ط§ظ„ظ…ط¨ط§ط±ط§ط©");
              setLiveNotes("طµط§ظپط±ط© ط§ظ„ظ†ظ‡ط§ظٹط© â€” ط§ظ„ظ†طھظٹط¬ط© ط§ظ„ظ†ظ‡ط§ط¦ظٹط© ظ„ظ„ظ…ط¨ط§ط±ط§ط©");
              saveLiveMatch(true, "score");
            }}
          >
            <span>ظ†ظ‡ط§ظٹط© ط§ظ„ظ…ط§طھط´</span>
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
            <span>{liveActive ? "طھط­ط¯ظٹط« ط¥ط¹ط¯ط§ط¯ط§طھ ط§ظ„ظ„ط§ظٹظپ" : "ظپطھط­ ط§ظ„ظ„ط§ظٹظپ ط§ظ„ط¢ظ†"}</span>
          </button>

          <button
            type="button"
            className="hud-btn transition hover:border-white/25"
            disabled={liveSaving}
            onClick={() => saveLiveMatch(true, "score")}
          >
            <span>طھط­ط¯ظٹط« ط§ظ„ظ†طھظٹط¬ط© ظپظ‚ط·</span>
          </button>

          {liveActive && (
            <button
              type="button"
              className="hud-btn border-red-500/50 text-red-300"
              disabled={liveSaving}
              onClick={() => saveLiveMatch(false, "stop")}
            >
              <span>ط¥ظٹظ‚ط§ظپ ط§ظ„ظ„ط§ظٹظپ</span>
            </button>
          )}

          {liveFeedback && (
            <span className="text-xs font-semibold text-emerald-300">{liveFeedback}</span>
          )}
        </div>
      </Panel>


      <Panel
          title="ظ‚ط§ط¦ظ…ط© ط§ظ„ظ…ط¯ط±ط¨ظٹظ†"
          aside={
            <Chip tone="sig">
              <Users className="h-3.5 w-3.5" />
              <span>{coaches.length} ظ…ط¯ط±ط¨</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddCoach} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                className="hud-input text-sm"
                value={coachName}
                onChange={(e) => setCoachName(e.target.value)}
                placeholder="ط§ط³ظ… ط§ظ„ظ…ط¯ط±ط¨"
                aria-label="ط§ط³ظ… ط§ظ„ظ…ط¯ط±ط¨"
              />
              <input
                className="hud-input text-sm"
                value={coachRole}
                onChange={(e) => setCoachRole(e.target.value)}
                placeholder="ط§ظ„طھط®طµطµ / ط§ظ„ظپط¦ط©"
                aria-label="طھط®طµطµ ط§ظ„ظ…ط¯ط±ط¨"
              />
              <input
                className="hud-input hud-num text-sm uppercase"
                value={coachCode}
                onChange={(e) => setCoachCode(e.target.value)}
                placeholder="ظƒظˆط¯ (ط§ط®طھظٹط§ط±ظٹ)"
                aria-label="ظƒظˆط¯ ط§ظ„ظ…ط¯ط±ط¨"
              />
            </div>

            <div className="flex flex-col items-start gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>ط¥ط¶ط§ظپط© ظ…ط¯ط±ط¨</span>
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
                      {c.code ? ` â€¢ ${c.code}` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="hud-btn shrink-0 px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeleteCoach(c.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ط­ط°ظپ</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">ظ„ظ… طھطھظ… ط¥ط¶ط§ظپط© ظ…ط¯ط±ط¨ظٹظ† ط¨ط¹ط¯.</p>
            )}
          </div>
        </Panel>

        <Panel
          title="ط¯ظ„ظٹظ„ ط§ظ„ظ„ط§ط¹ط¨ظٹظ† ظˆط¥ط¶ط§ظپط© ظˆط­ط°ظپ ط§ظ„ظ„ط§ط¹ط¨ظٹظ†"
          aside={<Chip tone="ok">{filteredPlayers.length} ظ„ط§ط¹ط¨</Chip>}
        >
          <div className="mb-3">
            <label htmlFor="admin-player-search" className="sr-only">
              ط¨ط­ط« ط¹ظ† ظ„ط§ط¹ط¨
            </label>
            <div className="relative flex items-center">
              <Search className="hud-dim pointer-events-none absolute start-3 h-4 w-4" />
              <input
                id="admin-player-search"
                className="hud-input ps-9 text-sm"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="ط§ط¨ط­ط« ط¨ط§ظ„ط§ط³ظ… ط£ظˆ ط§ظ„ظƒظˆط¯ ط£ظˆ ط§ظ„ظ…ط±ظƒط²..."
              />
            </div>
          </div>

          <form onSubmit={handleAddPlayer} className="mb-3 grid gap-2.5 rounded-xl border border-white/10 bg-black/35 p-3">
            <div className="grid gap-2.5 sm:grid-cols-3">
              <input
                className="hud-input text-sm"
                value={newPlayerName}
                onChange={(e) => setNewPlayerName(e.target.value)}
                placeholder="ط§ط³ظ… ط§ظ„ظ„ط§ط¹ط¨"
                aria-label="ط§ط³ظ… ط§ظ„ظ„ط§ط¹ط¨ ط§ظ„ط¬ط¯ظٹط¯"
              />
              <input
                className="hud-input text-sm"
                value={newPlayerPos}
                onChange={(e) => setNewPlayerPos(e.target.value)}
                placeholder="ط§ظ„ظ…ط±ظƒط²"
                aria-label="ظ…ط±ظƒط² ط§ظ„ظ„ط§ط¹ط¨ ط§ظ„ط¬ط¯ظٹط¯"
              />
              <input
                className="hud-input hud-num text-sm uppercase"
                value={newPlayerCode}
                onChange={(e) => setNewPlayerCode(e.target.value)}
                placeholder="ظƒظˆط¯ (ط§ط®طھظٹط§ط±ظٹ)"
                aria-label="ظƒظˆط¯ ط§ظ„ظ„ط§ط¹ط¨ ط§ظ„ط¬ط¯ظٹط¯"
              />
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>ط¥ط¶ط§ظپط© ظ„ط§ط¹ط¨</span>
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
                    {p.position} â€¢ <span className="hud-num">{p.code}</span>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {p.code && <CopyButton text={p.code} label="ط§ظ„ظƒظˆط¯" small />}
                  {p.code && <CopyButton text={playerLink(p.code)} label="ط§ظ„ط±ط§ط¨ط·" small />}
                  <button
                    type="button"
                    className="hud-btn shrink-0 px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeletePlayer(p, idx)}
                    aria-label="ط­ط°ظپ ط§ظ„ظ„ط§ط¹ط¨"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>ط­ط°ظپ</span>
                  </button>
                </div>
              </div>
            ))}
            {!players.loading && filteredPlayers.length === 0 && (
              <p className="hud-dim py-4 text-center text-xs">ظ„ط§ طھظˆط¬ط¯ ظ†طھط§ط¦ط¬ ظ…ط·ط§ط¨ظ‚ط©.</p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-6">
        <Panel
          title="ط±ظپط¹ ظˆظ…ط³ط­ ط§ظ„ظ…ظ†ط´ظˆط±ط§طھ ط§ظ„ظ…ظ‡ظ…ط© ظ„ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©"
          aside={
            <Chip tone="sig">
              <Megaphone className="h-3.5 w-3.5" />
              <span>ظ…ظ†ط´ظˆط±ط§طھ ({newsList.length})</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddNews} className="grid gap-3.5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label htmlFor="news-title" className="hud-dim mb-1 block text-xs font-semibold">
                  ط¹ظ†ظˆط§ظ† ط§ظ„ظ…ظ†ط´ظˆط± ط§ظ„ظ…ظ‡ظ…
                </label>
                <input
                  id="news-title"
                  className="hud-input text-sm"
                  value={newsTitle}
                  onChange={(e) => setNewsTitle(e.target.value)}
                  placeholder="ظ…ط«ط§ظ„: ظ…ظˆط¹ط¯ ط¨ط¯ط§ظٹط© ط§ظ„ظ…ط¹ط³ظƒط±"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="news-tag" className="hud-dim mb-1 block text-xs font-semibold">
                  ط§ظ„طھطµظ†ظٹظپ
                </label>
                <input
                  id="news-tag"
                  className="hud-input text-sm"
                  value={newsTag}
                  onChange={(e) => setNewsTag(e.target.value)}
                  placeholder="ظ…ظ†ط´ظˆط± ظ…ظ‡ظ…"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="news-date" className="hud-dim mb-1 block text-xs font-semibold">
                  ط§ظ„طھط§ط±ظٹط® ط£ظˆ ط§ظ„ظ…ظˆظ‚ط¹
                </label>
                <input
                  id="news-date"
                  className="hud-input text-sm"
                  value={newsDate}
                  onChange={(e) => setNewsDate(e.target.value)}
                  placeholder="ط§ظ„ظ…ط¯ظٹظ†ط© ط§ظ„ظ…ظ†ظˆط±ط© â€¢ ط­ظٹ ط§ظ„ط±ظˆط§ط¨ظٹ"
                  autoComplete="off"
                />
              </div>
            </div>

            <div>
              <label htmlFor="news-body" className="hud-dim mb-1 block text-xs font-semibold">
                ظ†طµ ط§ظ„ظ…ظ†ط´ظˆط±
              </label>
              <textarea
                id="news-body"
                rows={3}
                className="hud-input text-sm"
                value={newsBody}
                onChange={(e) => setNewsBody(e.target.value)}
                placeholder="ط§ظƒطھط¨ ط§ظ„ظ…ظ†ط´ظˆط± ط§ظ„ظ…ظ‡ظ… ظ‡ظ†ط§..."
              />
            </div>

            <div className="flex flex-col items-start gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>ط±ظپط¹ ط§ظ„ظ…ظ†ط´ظˆط±</span>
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
                    aria-label="ظ…ط³ط­ ط§ظ„ظ…ظ†ط´ظˆط±"
                  >
                    <Trash2 className="h-4 w-4" />
                    <span>ظ…ط³ط­</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">
                ظ„ط§ طھظˆط¬ط¯ ظ…ظ†ط´ظˆط±ط§طھ ط­ط§ظ„ظٹط§ظ‹. ط£ظٹ ظ…ظ†ط´ظˆط± طھط±ظپط¹ظ‡ ط³ظٹط¸ظ‡ط± ظ‡ظ†ط§ ظˆظ…ط¹ظ‡ ط²ط± ظ„ظ…ط³ط­ظ‡.
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Panel
          title="طµظˆط± ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط© (ط§ظ„ظ…ط¹ط±ط¶)"
          aside={
            <Chip tone="sig">
              <Images className="h-3.5 w-3.5" />
              <span>{galleryList.length} طµظˆط±ط©</span>
            </Chip>
          }
        >
          <form onSubmit={handleAddGallery} className="grid gap-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="hud-input text-sm"
                value={galTitle}
                onChange={(e) => setGalTitle(e.target.value)}
                placeholder="ط¹ظ†ظˆط§ظ† ط§ظ„طµظˆط±ط©"
                aria-label="ط¹ظ†ظˆط§ظ† ط§ظ„طµظˆط±ط©"
              />
              <input
                className="hud-input hud-num text-sm"
                value={galUrl}
                onChange={(e) => setGalUrl(e.target.value)}
                placeholder="ط±ط§ط¨ط· ط§ظ„طµظˆط±ط© https://..."
                aria-label="ط±ط§ط¨ط· ط§ظ„طµظˆط±ط©"
                dir="ltr"
              />
            </div>
            <input
              className="hud-input text-sm"
              value={galCaption}
              onChange={(e) => setGalCaption(e.target.value)}
              placeholder="ظˆطµظپ ظ‚طµظٹط± ظ„ظ„طµظˆط±ط© (ط§ط®طھظٹط§ط±ظٹ)"
              aria-label="ظˆطµظپ ط§ظ„طµظˆط±ط©"
            />
            <div className="flex flex-col items-start gap-1.5">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <Plus className="h-4 w-4" />
                <span>ط¥ط¶ط§ظپط© طµظˆط±ط© ظ„ظ„ظ…ط¹ط±ط¶</span>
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
                    <span>ط­ط°ظپ</span>
                  </button>
                </div>
              ))
            ) : (
              <p className="hud-dim py-3 text-center text-xs">ظ„ط§ طھظˆط¬ط¯ طµظˆط± ظپظٹ ط§ظ„ظ…ط¹ط±ط¶ ط­ط§ظ„ظٹط§ظ‹.</p>
            )}
          </div>
        </Panel>

        <Panel
          title="ط£ظپط¶ظ„ ظ„ط§ط¹ط¨ ظپظٹ ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©"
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
                placeholder="ط§ط³ظ… ط£ظپط¶ظ„ ظ„ط§ط¹ط¨"
                aria-label="ط§ط³ظ… ط£ظپط¶ظ„ ظ„ط§ط¹ط¨"
              />
              <input
                className="hud-input text-sm"
                value={bpPosition}
                onChange={(e) => setBpPosition(e.target.value)}
                placeholder="ط§ظ„ظ…ط±ظƒط² (ظ…ط«ط§ظ„: ظ…ظ‡ط§ط¬ظ…)"
                aria-label="ظ…ط±ظƒط² ط£ظپط¶ظ„ ظ„ط§ط¹ط¨"
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <input
                className="hud-input hud-num text-sm uppercase"
                value={bpCode}
                onChange={(e) => setBpCode(e.target.value)}
                placeholder="ظƒظˆط¯ ط§ظ„ظ„ط§ط¹ط¨ (ظ…ط«ط§ظ„: SMA-2001)"
                aria-label="ظƒظˆط¯ ط£ظپط¶ظ„ ظ„ط§ط¹ط¨"
              />
              <input
                className="hud-input text-sm"
                value={bpNote}
                onChange={(e) => setBpNote(e.target.value)}
                placeholder="ط³ط¨ط¨ ط§ظ„طھظƒط±ظٹظ… ط£ظˆ ط§ظ„ط£ط¯ط§ط، ط§ظ„ظ…ظ…ظٹط²"
                aria-label="ظ…ظ„ط§ط­ط¸ط© ط£ظپط¶ظ„ ظ„ط§ط¹ط¨"
              />
            </div>
            <div className="flex flex-col items-start gap-1.5">
              <div className="flex flex-wrap gap-2">
                <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                  <Award className="h-4 w-4" />
                  <span>ط­ظپط¸ ط£ظپط¶ظ„ ظ„ط§ط¹ط¨</span>
                </button>
                {bestPlayer && (
                  <button type="button" className="hud-btn w-fit shrink-0" data-tone="bad" onClick={handleClearBestPlayer}>
                    <Trash2 className="h-4 w-4" />
                    <span>ظ…ط³ط­</span>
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
                {bestPlayer.position || "ظ„ط§ط¹ط¨ ط§ظ„ط£ظƒط§ط¯ظٹظ…ظٹط©"}
                {bestPlayer.code ? ` â€¢ ${bestPlayer.code}` : ""}
              </div>
              {bestPlayer.note && <p className="hud-dim mt-1 text-xs">{bestPlayer.note}</p>}
            </div>
          )}
        </Panel>
      </div>


      <div className="mt-6">
        <Panel
          title="طھط؛ظٹظٹط± ط±ظ…ط² / ط¨ط§ط³ظˆط±ط¯ ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط©"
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
                  ط§ظ„ط±ظ…ط² ط§ظ„ط­ط§ظ„ظٹ
                </label>
                <input
                  id="current-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={currentPinInput}
                  onChange={(e) => setCurrentPinInput(e.target.value)}
                  placeholder="ط§ظ„ط±ظ…ط² ط§ظ„ط­ط§ظ„ظٹ"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="new-admin-pin" className="hud-dim mb-1 block text-xs font-semibold">
                  ط§ظ„ط±ظ…ط² ط§ظ„ط¬ط¯ظٹط¯
                </label>
                <input
                  id="new-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={newPinInput}
                  onChange={(e) => setNewPinInput(e.target.value)}
                  placeholder="4 ط£ط­ط±ظپ/ط£ط±ظ‚ط§ظ… ط¹ظ„ظ‰ ط§ظ„ط£ظ‚ظ„"
                  autoComplete="off"
                />
              </div>
              <div>
                <label htmlFor="confirm-admin-pin" className="hud-dim mb-1 block text-xs font-semibold">
                  طھط£ظƒظٹط¯ ط§ظ„ط±ظ…ط² ط§ظ„ط¬ط¯ظٹط¯
                </label>
                <input
                  id="confirm-admin-pin"
                  type="password"
                  className="hud-input hud-num text-sm tracking-widest"
                  value={confirmPinInput}
                  onChange={(e) => setConfirmPinInput(e.target.value)}
                  placeholder="ط£ط¹ط¯ ظƒطھط§ط¨ط© ط§ظ„ط±ظ…ط² ط§ظ„ط¬ط¯ظٹط¯"
                  autoComplete="off"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button type="submit" className="hud-btn w-fit shrink-0" data-solid="">
                <KeyRound className="h-4 w-4" />
                <span>ط­ظپط¸ ط§ظ„ط±ظ…ط² ط§ظ„ط¬ط¯ظٹط¯</span>
              </button>
              <button
                type="button"
                className="hud-btn w-fit shrink-0"
                onClick={handleResetDefaultAdminPin}
              >
                <span>ط§ط³طھط¹ط§ط¯ط© ط§ظ„ط±ظ…ط² ط§ظ„ط§ظپطھط±ط§ط¶ظٹ</span>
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
          title="ط­ط§ظ„ط© ط§ظ„ظˆط§ط¬ظ‡ط§طھ ظˆط§ظ„طھظ†ط¨ظٹظ‡ط§طھ"
          aside={<Chip tone="sig">Push: {perm}</Chip>}
        >
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {stats.data.health.map((h) => (
              <div key={h.path} className="hud-row">
                <span className="hud-num text-xs text-zinc-200" dir="ltr">
                  {h.path}
                </span>
                <Chip tone={h.ok ? "ok" : "bad"}>{h.ok ? "ظ…طھطµظ„" : "ط®ط·ط£"}</Chip>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center gap-2">
            <button type="button" className="hud-btn w-fit" data-tone="wait" onClick={testNtfy}>
              <BellRing className="h-4 w-4" />
              <span>ط§ط®طھط¨ط§ط± ntfy</span>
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
      setAuthError("ط£ط¯ط®ظ„ ط±ظ…ط² ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط© ط£ظˆظ„ط§ظ‹.");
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
        setAuthError("ط±ظ…ط² ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط© ط؛ظٹط± طµط­ظٹط­.");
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
          title="ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط©"
          sub="ط£ط¯ط®ظ„ ط±ظ…ط² ط§ظ„ظˆطµظˆظ„ ط§ظ„ط¥ط¯ط§ط±ظٹ ظ„ظپطھط­ ظ„ظˆط­ط© ط§ظ„طھط­ظƒظ… ظˆظ…طھط§ط¨ط¹ط© ط­ط§ظ„ط© ط§ظ„ظ…ظ†ط¸ظˆظ…ط© ظˆط§ظ„ظ„ط§ط¹ط¨ظٹظ†."
        />

        <div className="mx-auto max-w-md">
          <Panel
            title="طھط³ط¬ظٹظ„ ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط©"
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
                  ط±ظ…ط² ط¯ط®ظˆظ„ ط§ظ„ط¥ط¯ط§ط±ط©
                </label>
                <input
                  id="admin-pin-input"
                  type="password"
                  className="hud-input hud-num text-lg font-bold tracking-widest"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="ط£ط¯ط®ظ„ ط±ظ…ط² ط§ظ„ط¥ط¯ط§ط±ط©"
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
                  <span>طھط°ظƒط±ظ†ظٹ ظˆط¹ط¯ظ… ط·ظ„ط¨ ط§ظ„ط±ظ…ط² ظƒظ„ ظ…ط±ط©</span>
                </span>
              </label>
              <button type="submit" className="hud-btn w-full justify-center" data-solid="" disabled={checking}>
                <ShieldCheck className="h-4 w-4" />
                <span>{checking ? "ط¬ط§ط±ظچ ط§ظ„طھط­ظ‚ظ‚..." : "ط¯ط®ظˆظ„ ظ„ظˆط­ط© ط§ظ„ط¥ط¯ط§ط±ط©"}</span>
              </button>
            </form>
          </Panel>
        </div>
      </>
    );
  }

  return <AdminDashboardContent onLogout={handleAdminLogout} />;
}

