import { useSyncExternalStore } from "react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { formatCount } from "@/lib/utils";

// A fresh receipt for each ad, never a visitor ID. Keep it only until the
// server confirms the tap, so a lost response can be retried safely.
type Like = { receipt?: string; pending?: boolean; total?: number };
const likes = new Map<string, Like>();
const listeners = new Set<() => void>();
const prefix = "ads-sl:like:";

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function readLike(id: string) {
  if (!likes.has(id)) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(prefix + id);
    } catch {
      // Still support visitors with browser storage disabled.
    }
    likes.set(id, saved && /^\d+$/.test(saved)
      ? { total: Number(saved) }
      : { receipt: saved || undefined });
  }
  return likes.get(id)!;
}

function publish(id: string, state: Like) {
  likes.set(id, state);
  listeners.forEach(listener => listener());
}

window.addEventListener("storage", event => {
  if (!event.key?.startsWith(prefix) || !event.newValue) return;
  const id = event.key.slice(prefix.length);
  if (/^\d+$/.test(event.newValue)) publish(id, { total: Number(event.newValue) });
});

function remember(id: string, value: string) {
  try {
    localStorage.setItem(prefix + id, value);
  } catch {
    // The in-memory state still prevents repeat taps on this page.
  }
}

function newReceipt() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Older mobile browsers also support secure random bytes.
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(........)(....)(....)(....)(............)$/, "$1-$2-$3-$4-$5");
}

async function like(id: string) {
  const current = readLike(id);
  if (current.pending || current.total !== undefined) return;

  try {
    const receipt = current.receipt ?? newReceipt();
    remember(id, receipt);
    publish(id, { pending: true, receipt });

    // Bypass the signed-in client so even members send no account session.
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/like_ad_once`, {
      method: "POST",
      credentials: "omit",
      referrerPolicy: "no-referrer",
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ _ad_id: id, _receipt: receipt }),
      signal: AbortSignal.timeout?.(15000),
    });
    if (!response.ok) throw new Error("Like failed");
    const total = await response.json();
    if (!Number.isSafeInteger(total) || total < 1) throw new Error("Ad unavailable");
    remember(id, String(total));
    publish(id, { total });
  } catch {
    const latest = readLike(id);
    if (latest.total !== undefined) return;
    publish(id, { receipt: latest.receipt });
    toast.error("Couldn’t save your like. Please try again.");
  }
}

type Props = { adId: string; count: number; compact?: boolean };

export default function AdLikeButton({ adId, count, compact }: Props) {
  const state = useSyncExternalStore(subscribe, () => readLike(adId));
  const pressed = !!state.pending || state.total !== undefined;
  const total = Math.max(count, state.total ?? 0) + (state.pending ? 1 : 0);

  return (
    <button
      type="button"
      aria-label={`Like this ad, ${total} ${total === 1 ? "like" : "likes"}`}
      aria-pressed={pressed}
      aria-busy={!!state.pending}
      aria-disabled={pressed}
      onClick={() => void like(adId)}
      className={`relative z-10 inline-flex shrink-0 items-center justify-center gap-1 rounded-md touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 transition-colors ${
        compact ? "min-h-10 min-w-10 -my-3 -mx-1" : "min-h-11 min-w-11 px-1 -mx-1"
      } ${pressed ? "text-blue-600 cursor-default" : "hover:text-blue-600"}`}
    >
      <ThumbsUp aria-hidden="true" className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} fill={pressed ? "currentColor" : "none"} />
      <span aria-live="polite">{formatCount(total)}</span>
    </button>
  );
}
