import { watchPublications } from "@/lib/watchPublications";
import { useEffect, useState } from "react";
import { publicSupabase } from "@/lib/publicSupabase";
import type { Database } from "@/integrations/supabase/types";

type Row = Omit<Database["public"]["Tables"]["ads"]["Row"], "status" | "updated_at" | "user_id" | "rejection_reason" | "scheduled_at">;

export function useListings(category: string | null, district: string | null) {
  const key = JSON.stringify([category, district]);
  const [result, setResult] = useState<{key: string; ads: Row[]; error: boolean} | null>(null);
  useEffect(() => {
    if (!category && !district) return;
    let cancelled = false;
    let newest: string | null | undefined;
    const fetchListings = async () => {
      const rows: Row[] = [];
      for (;;) {
        let query = publicSupabase.from("ads")
          .select("id, title, description, image_url, additional_image_urls, badge, cashback, category, created_at, approved_at, view_count, favorite_count, contact_phone, contact_whatsapp, location, verified_member, slug")
          .eq("status", "approved").not("slug", "is", null)
          .order("approved_at", { ascending: false, nullsFirst: false }).order("id");
        if (category) query = query.eq("category", category);
        if (district) query = query.eq("location", district);
        const { data, error } = await query.range(rows.length, rows.length + 499);
        if (cancelled) return;
        if (error || !data) {
          if (newest === undefined) setResult({ key, ads: [], error: true });
          return;
        }
        rows.push(...data);
        if (data.length < 500) break;
      }
      newest = rows[0]?.id ?? null;
      setResult({ key, ads: rows, error: false });
    };
    fetchListings();
    const unwatch = watchPublications(() => newest, fetchListings, category, district);
    return () => { cancelled = true; unwatch(); };
  }, [category, district, key]);
  return result?.key === key ? { ...result, loading: false } : { ads: [], loading: true, error: false };
}
