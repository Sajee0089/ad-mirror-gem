import { useSyncExternalStore } from "react";
import { ThumbsUp } from "lucide-react";
import { toast } from "sonner";
import { formatCount } from "@/lib/utils";

// Each ad has a different random receipt. Keep it in this browser while
// liked so only the original browser can request removal.
type Like = { receipt?: string; liked: boolean; pending?: boolean; total?: number };
const likes = new Map<string, Like>();
const listeners = new Set<() => void>();
const prefix = "ads-sl:like:";

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

function fromStorage(saved: string | null): Like {
  // The original version kept just a count, with no proof for removal.
  if (saved && /^\d+$/.test(saved)) return { liked: true };
  if (saved?.startsWith("liked:")) return { liked: true, receipt: saved.slice(6) };
  return { liked: false, receipt: saved || undefined };
}

function readLike(id: string) {
  if (!likes.has(id)) {
    let saved: string | null = null;
    try {
      saved = localStorage.getItem(prefix + id);
    } catch {
      // Still support visitors with browser storage disabled.
    }
    likes.set(id, fromStorage(saved));
  }
  return likes.get(id)!;
}

function publish(id: string, state: Like) {
  likes.set(id, state);
  listeners.forEach(listener => listener());
}

window.addEventListener("storage", event => {
  if (!event.key?.startsWith(prefix)) return;
  const id = event.key.slice(prefix.length);
  const next = fromStorage(event.newValue);
  const previous = likes.get(id);
  if (previous?.total !== undefined) {
    next.total = Math.max(0, previous.total + Number(next.liked) - Number(previous.liked));
  }
  publish(id, next);
});

function remember(id: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(prefix + id);
    else localStorage.setItem(prefix + id, value);
  } catch {
    // The in-memory state still works until the visitor leaves.
  }
}

function newReceipt() {
  if (crypto.randomUUID) return crypto.randomUUID();
  // Older mobile browsers also support secure random bytes.
  const hex = Array.from(crypto.getRandomValues(new Uint8Array(16)),
    byte => byte.toString(16).padStart(2, "0")).join("");
  return hex.replace(/^(........)(....)(....)(....)(............)$/, "$1-$2-$3-$4-$5");
}

async function toggleLike(id: string, count: number) {
  const current = readLike(id);
  if (current.pending) return;
  if (current.liked && !current.receipt) {
    toast.info("This older like has no saved receipt and can’t be removed.");
    return;
  }
  const liked = !current.liked;
  const action = liked ? "like_ad_once" : "unlike_ad_once";
  let receipt = current.receipt;

  try {
    receipt ??= newReceipt();
    if (liked) remember(id, receipt);
    publish(id, { pending: true, liked, receipt, total: Math.max(0, count + (liked ? 1 : -1)) });

    // Bypass the signed-in client so even members send no account session.
    const response = await fetch(`${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/${action}`, {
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
    if (!Number.isSafeInteger(total) || total < 0) throw new Error("Ad unavailable");
    remember(id, liked ? `liked:${receipt}` : null);
    publish(id, { liked, receipt: liked ? receipt : undefined, total });
  } catch {
    publish(id, { ...current, receipt });
    toast.error(liked ? "Couldn’t save your like. Please try again." : "Couldn’t remove your like. Please try again.");
  }
}

type Props = { adId: string; count: number; compact?: boolean; actionClassName?: string };

export function AdLikeCount({ adId, count }: Pick<Props, "adId" | "count">) {
  const state = useSyncExternalStore(subscribe, () => readLike(adId));
  const total = state.total ?? count;
  return (
    <span aria-live="polite" className="whitespace-nowrap text-sm text-muted-foreground">
      {formatCount(total)} {total === 1 ? "like" : "likes"}
    </span>
  );
}

export default function AdLikeButton({ adId, count, compact, actionClassName }: Props) {
  const state = useSyncExternalStore(subscribe, () => readLike(adId));
  const pressed = state.liked;
  const total = state.total ?? count;

  return (
    <button
      type="button"
      aria-label={`${pressed ? "Remove like" : "Like this ad"}, ${total} ${total === 1 ? "like" : "likes"}`}
      aria-pressed={pressed}
      aria-busy={!!state.pending}
      aria-disabled={!!state.pending}
      onClick={() => void toggleLike(adId, total)}
      className={actionClassName ?? `relative z-10 inline-flex shrink-0 items-center justify-center gap-1 rounded-md touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-600 transition-colors ${
        compact ? "min-h-10 min-w-10 -my-3 -mx-1" : "min-h-11 min-w-11 px-1 -mx-1"
      } ${pressed ? "text-blue-600" : "[@media(hover:hover)]:hover:text-blue-600"}`}
    >
      <ThumbsUp aria-hidden="true" className={compact ? "w-3.5 h-3.5" : "w-4 h-4"} fill={pressed ? "currentColor" : "none"} />
      {actionClassName ? (pressed ? "Liked" : "Like") : (
        <span aria-live="polite">{formatCount(total)}</span>
      )}
    </button>
  );
}
