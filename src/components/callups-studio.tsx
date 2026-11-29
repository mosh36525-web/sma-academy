"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BellRing, Calendar, CheckCircle2, MapPin, Send, Trash2, UserCheck } from "lucide-react";
import { Chip, Panel } from "@/components/hud";
import { loadPlayers, sendNtfy, type Player } from "@/lib/api";

export interface CallupRecord {
  id: string;
  playerName: string;
  playerCode: string;
  callupType: string;
  dateTime: string;
  location: string;
  notes: string;
  status: "نشط" | "مؤكد" | "ملغي";
  createdAt: string;
}

const STORAGE_KEY = "sma_callups_v2";

function readLocalCallups(): CallupRecord[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeLocalCallups(items: CallupRecord[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    window.dispatchEvent(new Event("storage"));
  } catch {}
}


async function dispatchCallupNtfy(title: string, message: string): Promise<boolean> {
  const topic =
    (typeof window !== "undefined" &&
      (window.localStorage.getItem("sma_ntfy_topic") ||
        window.localStorage.getItem("ntfy_topic") ||
        "")) ||
    "sma-academy-callups";

  try {
    const res = await fetch("/api/ntfy", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic, title, message }),
    });
    if (res.ok) return true;
  } catch {}

  try {
    const directRes = await fetch(`https://ntfy.sh/${encodeURIComponent(topic)}`, {
      method: "POST",
      headers: {
        "Title": encodeURIComponent(title),
        "Priority": "high",
      },
      body: message,
    });
    return directRes.ok;
  } catch {
    return false;
  }
}

export function CallupsStudio({ compact = false }: { compact?: boolean }) {
  const [players, setPlayers] = useState<Player[]>([]);
  const [callups, setCallups] = useState<CallupRecord[]>(() => readLocalCallups());
  const [selectedCode, setSelectedCode] = useState("");
  const [playerName, setPlayerName] = useState("");
  const [playerCode, setPlayerCode] = useState("");
  const [callupType, setCallupType] = useState("مباراة ودية");
  const [dateTime, setDateTime] = useState("");
  const [location, setLocation] = useState("المدينة المنورة • حي الروابي");
  const [notes, setNotes] = useState("");
  const [notifyPush, setNotifyPush] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [filterQuery, setFilterQuery] = useState("");

  async function syncCallups() {
    const local = readLocalCallups();
    try {
      const res = await fetch("/api/callups", { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        const arr = Array.isArray(data)
          ? data
          : Array.isArray(data?.callups)
            ? data.callups
            : Array.isArray(data?.data)
              ? data.data
              : [];
        const mapped: CallupRecord[] = arr.map((item: any, idx: number) => ({
          id: String(item?.id ?? item?._id ?? `api-callup-${idx}`),
          playerName: String(item?.playerName ?? item?.player_name ?? item?.name ?? item?.title ?? "لاعب").trim(),
          playerCode: String(item?.playerCode ?? item?.player_code ?? item?.code ?? "").trim().toUpperCase(),
          callupType: String(item?.callupType ?? item?.callup_type ?? item?.type ?? "استدعاء").trim(),
          dateTime: String(item?.dateTime ?? item?.date_time ?? item?.date ?? "").trim(),
          location: String(item?.location ?? item?.venue ?? "المدينة المنورة • حي الروابي").trim(),
          notes: String(item?.notes ?? item?.description ?? item?.message ?? "").trim(),
          status: (item?.status === "مؤكد" || item?.status === "ملغي" ? item.status : "نشط"),
          createdAt: String(item?.createdAt ?? item?.created_at ?? "").trim(),
        }));
        const merged = [...local];
        for (const remoteItem of mapped) {
          if (
            !merged.some(
              (m) =>
                m.id === remoteItem.id ||
                (remoteItem.playerCode &&
                  m.playerCode === remoteItem.playerCode &&
                  m.dateTime &&
                  m.dateTime === remoteItem.dateTime)
            )
          ) {
            merged.push(remoteItem);
          }
        }
        setCallups(merged);
        return;
      }
    } catch {}
    setCallups(local);
  }

  useEffect(() => {
    loadPlayers().then((list) => setPlayers(Array.isArray(list) ? list : [])).catch(() => {});
    syncCallups();
    const onStorage = () => setCallups(readLocalCallups());
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  function handleSelectPlayer(codeVal: string) {
    setSelectedCode(codeVal);
    if (!codeVal) return;
    const found = players.find((p) => String(p.code || "").toUpperCase() === codeVal.toUpperCase());
    if (found) {
      setPlayerName(found.name || "");
      setPlayerCode((found.code || "").toUpperCase());
    }
  }

  async function handleCreateCallup(e: FormEvent) {
    e.preventDefault();
    setFeedback(null);
    const cleanName = playerName.trim();
    const cleanCode = playerCode.trim().toUpperCase();
    if (!cleanName && !cleanCode) {
      setFeedback({ ok: false, text: "اختر لاعباً أو أدخل اسم اللاعب أو كود العضوية." });
      return;
    }

    setSubmitting(true);
    const record: CallupRecord = {
      id: `callup-${Date.now()}`,
      playerName: cleanName || cleanCode,
      playerCode: cleanCode,
      callupType: callupType.trim() || "استدعاء",
      dateTime: dateTime.trim() || "حسب الجدول المعلن",
      location: location.trim() || "المدينة المنورة • حي الروابي",
      notes: notes.trim(),
      status: "نشط",
      createdAt: new Date().toLocaleString("ar-SA"),
    };

    try {
      await fetch("/api/callups", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: record.id,
          player_name: record.playerName,
          player_code: record.playerCode,
          callup_type: record.callupType,
          date: record.dateTime,
          location: record.location,
          notes: record.notes,
          status: record.status,
        }),
      });
    } catch {}

    const updated = [record, ...callups];
    setCallups(updated);
    writeLocalCallups(updated);

    if (notifyPush) {
      const ntfyTitle = `استدعاء جديد: ${record.playerName}`;
      const ntfyBody = `${record.callupType}${record.playerCode ? ` (${record.playerCode})` : ""} | الموعد: ${record.dateTime} | الموقع: ${record.location}${record.notes ? ` | ملاحظات: ${record.notes}` : ""}`;
      try { await sendNtfy({ title: ntfyTitle, message: ntfyBody }); } catch {}
      const sentOk = await dispatchCallupNtfy(ntfyTitle, ntfyBody);
      setSubmitting(false);
      setFeedback({
        ok: true,
        text: sentOk
          ? "تم إرسال الاستدعاء وإرسال التنبيه إلى ntfy بنجاح."
          : "تم حفظ الاستدعاء، وتأكد من ضبط اسم قناة ntfy لاستقبال الإشعار.",
      });
      return;
    }`,
          message: `${record.callupType}${record.playerCode ? ` (${record.playerCode})` : ""} — ${record.dateTime} — ${record.location}`,
        });
      } catch {}
    }

    setPlayerName("");
    setPlayerCode("");
    setSelectedCode("");
    setDateTime("");
    setNotes("");
    setSubmitting(false);
    setFeedback({ ok: true, text: "تم إرسال الاستدعاء وإضافته إلى قائمة الاستدعاءات بنجاح." });
  }

  function handleToggleStatus(id: string) {
    const updated = callups.map((item) => {
      if (item.id !== id) return item;
      const nextStatus: CallupRecord["status"] = item.status === "نشط" ? "مؤكد" : "نشط";
      return { ...item, status: nextStatus };
    });
    setCallups(updated);
    writeLocalCallups(updated);
  }

  async function handleDeleteCallup(id: string) {
    try {
      await fetch(`/api/callups?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch {}
    const updated = callups.filter((item) => item.id !== id);
    setCallups(updated);
    writeLocalCallups(updated);
    setFeedback({ ok: true, text: "تم حذف الاستدعاء." });
  }

  const filtered = callups.filter((item) => {
    const q = filterQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      item.playerName.toLowerCase().includes(q) ||
      item.playerCode.toLowerCase().includes(q) ||
      item.callupType.toLowerCase().includes(q) ||
      item.location.toLowerCase().includes(q)
    );
  });

  return (
    <Panel
      title="إدارة الاستدعاءات (Callups)"
      aside={
        <div className="flex items-center gap-2">
          <Chip tone="sig" live>
            <UserCheck className="h-3.5 w-3.5" />
            <span>{callups.length} استدعاء</span>
          </Chip>
        </div>
      }
      className={compact ? "" : "border-red-500/30"}
    >
      <form onSubmit={handleCreateCallup} className="grid gap-3.5">
        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="callup-select-player" className="hud-dim mb-1 block text-xs font-semibold">
              اختر من اللاعبين
            </label>
            <select
              id="callup-select-player"
              className="hud-input text-sm"
              value={selectedCode}
              onChange={(e) => handleSelectPlayer(e.target.value)}
            >
              <option value="">-- اختيار لاعب --</option>
              {players.map((p, idx) => (
                <option key={`${p.id || p.code || idx}`} value={p.code || ""}>
                  {p.name} {p.code ? `(${p.code})` : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="callup-player-name" className="hud-dim mb-1 block text-xs font-semibold">
              اسم اللاعب
            </label>
            <input
              id="callup-player-name"
              className="hud-input text-sm"
              value={playerName}
              onChange={(e) => setPlayerName(e.target.value)}
              placeholder="اسم اللاعب المستدعى"
              autoComplete="off"
            />
          </div>

          <div>
            <label htmlFor="callup-player-code" className="hud-dim mb-1 block text-xs font-semibold">
              كود اللاعب
            </label>
            <input
              id="callup-player-code"
              className="hud-input hud-num text-sm uppercase"
              value={playerCode}
              onChange={(e) => setPlayerCode(e.target.value)}
              placeholder="مثال: SMA-2001"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="callup-type" className="hud-dim mb-1 block text-xs font-semibold">
              نوع الاستدعاء
            </label>
            <select
              id="callup-type"
              className="hud-input text-sm"
              value={callupType}
              onChange={(e) => setCallupType(e.target.value)}
            >
              <option value="مباراة ودية">مباراة ودية</option>
              <option value="معسكر تدريبي">معسكر تدريبي</option>
              <option value="حصة تدريبية إضافية">حصة تدريبية إضافية</option>
              <option value="تقييم فني وبدني">تقييم فني وبدني</option>
              <option value="اجتماع فني">اجتماع فني</option>
            </select>
          </div>

          <div>
            <label htmlFor="callup-datetime" className="hud-dim mb-1 block text-xs font-semibold">
              الموعد / التاريخ والوقت
            </label>
            <input
              id="callup-datetime"
              className="hud-input text-sm"
              value={dateTime}
              onChange={(e) => setDateTime(e.target.value)}
              placeholder="مثال: الخميس 4:30 عصراً"
              autoComplete="off"
            />
          </div>

          <div>
            <label htmlFor="callup-location" className="hud-dim mb-1 block text-xs font-semibold">
              الملعب أو الموقع
            </label>
            <input
              id="callup-location"
              className="hud-input text-sm"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="المدينة المنورة • حي الروابي"
              autoComplete="off"
            />
          </div>
        </div>

        <div>
          <label htmlFor="callup-notes" className="hud-dim mb-1 block text-xs font-semibold">
            تعليمات أو ملاحظات الاستدعاء
          </label>
          <input
            id="callup-notes"
            className="hud-input text-sm"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="مثال: الحضور قبل الموعد بـ 30 دقيقة بالزي الرسمي..."
            autoComplete="off"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <button type="submit" className="hud-btn w-fit shrink-0" data-solid="" disabled={submitting}>
              <Send className="h-4 w-4" />
              <span>{submitting ? "جارٍ الإرسال..." : "إرسال استدعاء"}</span>
            </button>

            <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-zinc-200">
              <input
                type="checkbox"
                checked={notifyPush}
                onChange={(e) => setNotifyPush(e.target.checked)}
                className="h-4 w-4 accent-red-500"
              />
              <BellRing className="h-3.5 w-3.5 text-red-400" />
              <span>إرسال تنبيه فوري</span>
            </label>
          </div>

          {feedback && (
            <span
              role="status"
              className={feedback.ok ? "text-xs font-semibold text-emerald-400" : "text-xs font-semibold text-red-400"}
            >
              {feedback.text}
            </span>
          )}
        </div>
      </form>

      <div className="mt-5 border-t border-white/10 pt-4">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div className="text-sm font-bold text-white">سجل الاستدعاءات ({filtered.length})</div>
          <input
            className="hud-input max-w-xs text-xs"
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="ابحث باسم اللاعب أو الكود أو النوع..."
            aria-label="بحث في الاستدعاءات"
          />
        </div>

        {filtered.length > 0 ? (
          <div className="grid gap-2.5">
            {filtered.map((item) => (
              <div key={item.id} className="hud-row items-start gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{item.playerName}</span>
                    {item.playerCode && <Chip tone="sig">{item.playerCode}</Chip>}
                    <Chip tone="wait">{item.callupType}</Chip>
                    <Chip tone={item.status === "مؤكد" ? "ok" : "sig"}>{item.status}</Chip>
                  </div>
                  <div className="hud-dim mt-1.5 flex flex-wrap items-center gap-3 text-xs">
                    {item.dateTime && (
                      <span className="flex items-center gap-1">
                        <Calendar className="h-3.5 w-3.5" />
                        <span>{item.dateTime}</span>
                      </span>
                    )}
                    {item.location && (
                      <span className="flex items-center gap-1">
                        <MapPin className="h-3.5 w-3.5 text-red-400" />
                        <span>{item.location}</span>
                      </span>
                    )}
                  </div>
                  {item.notes && <p className="hud-dim mt-1 text-xs leading-relaxed">{item.notes}</p>}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    className="hud-btn px-2.5 py-1 text-xs"
                    data-tone="ok"
                    onClick={() => handleToggleStatus(item.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{item.status === "مؤكد" ? "نشط" : "تأكيد"}</span>
                  </button>
                  <button
                    type="button"
                    className="hud-btn px-2.5 py-1 text-xs"
                    data-tone="bad"
                    onClick={() => handleDeleteCallup(item.id)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="hud-dim py-4 text-center text-xs">
            لا توجد استدعاءات مسجلة حالياً. استخدم النموذج بالأعلى لإرسال استدعاء جديد.
          </p>
        )}
      </div>
    </Panel>
  );
}
