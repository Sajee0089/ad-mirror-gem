import { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { ArrowLeft, CheckCircle, XCircle, Clock, Trash2, Users, Send, ImagePlus, ShieldBan, ShieldCheck } from "lucide-react";
import MultiImageUpload from "@/components/MultiImageUpload";
import AdContactFields from "@/components/AdContactFields";
import { contactForSubmit, emptyContact, internationalPhone } from "@/lib/adContact";

import { scheduleDisplay, scheduleInput, scheduleInstant } from "@/lib/adSchedule";
import { useScheduleRefresh } from "@/hooks/useScheduleRefresh";

const ADMIN_COLUMNS = "id, title, description, category, image_url, status, badge, created_at, user_id, scheduled_at, cashback, verified_member, updated_at, contact_phone, contact_whatsapp";

type Ad = {
  id: string;
  title: string;
  description: string;
  category: string;
  image_url: string | null;
  status: string;
  badge: string | null;
  created_at: string;
  user_id: string;
  scheduled_at: string | null;
  updated_at: string;
  cashback: boolean;
  verified_member: boolean;
  contact_phone: string;
  contact_whatsapp: string | null;
};

type Member = {
  user_id: string;
  ad_count: number;
  is_blocked: boolean;
};

const categories = [
  "Spa",
  "Live Cam",
  "Girls Personal",
  "Boys Personal",
  "Shemale Personal",
  "Marriage Proposals",
  "Rooms",
  "Toys & Accessories",
];

const AdminAds = () => {
  const [ads, setAds] = useState<Ad[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [blockedIds, setBlockedIds] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminUserId, setAdminUserId] = useState<string>("");
  const [rejectId, setRejectId] = useState<string | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [filter, setFilter] = useState<"pending" | "approved" | "scheduled" | "rejected">("pending");
  const navigate = useNavigate();

  // Manual post form
  const [postTitle, setPostTitle] = useState("");
  const [postDesc, setPostDesc] = useState("");
  const [postCategory, setPostCategory] = useState("");
  const [postContact, setPostContact] = useState(emptyContact);
  const [repairAd, setRepairAd] = useState<Ad | null>(null);
  const [repairContact, setRepairContact] = useState(emptyContact);
  const [postImages, setPostImages] = useState<{ file: File; preview: string }[]>([]);
  const [postMainIndex, setPostMainIndex] = useState(0);
  const [posting, setPosting] = useState(false);

  const readVersion = useRef(0);
  const fetchAds = useCallback(async () => {
    const version = ++readVersion.current;
    const { data, error } = await supabase
      .from("ads")
      .select(ADMIN_COLUMNS)
      .order("created_at", { ascending: false });
    if (version !== readVersion.current) return;
    if (error) toast.error("Could not refresh ads");
    else setAds(data || []);
  }, []);

  useScheduleRefresh(ads, fetchAds);

  const replaceAd = (row: Ad) => {
    readVersion.current++;
    setAds((prev) => prev.map((ad) => ad.id === row.id ? row : ad));
  };

  const fetchBlocked = useCallback(async () => {
    const { data } = await supabase.from("blocked_users").select("user_id");
    if (data) setBlockedIds(new Set(data.map((b) => b.user_id)));
  }, []);

  const fetchMembers = useCallback(async () => {
    // Get unique users from ads table
    const { data: adsData } = await supabase
      .from("ads")
      .select("user_id");
    if (!adsData) return;

    const counts: Record<string, number> = {};
    adsData.forEach((a) => {
      counts[a.user_id] = (counts[a.user_id] || 0) + 1;
    });

    const { data: blocked } = await supabase.from("blocked_users").select("user_id");
    const blockedSet = new Set((blocked || []).map((b) => b.user_id));

    const memberList: Member[] = Object.entries(counts).map(([uid, count]) => ({
      user_id: uid,
      ad_count: count,
      is_blocked: blockedSet.has(uid),
    }));
    setMembers(memberList);
  }, []);

  useEffect(() => {
    const init = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) { navigate("/auth"); return; }

      const { data: roles } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", session.user.id)
        .eq("role", "admin");

      if (!roles || roles.length === 0) {
        toast.error("Access denied");
        navigate("/");
        return;
      }
      setIsAdmin(true);
      setAdminUserId(session.user.id);
      setLoading(true);
      await Promise.all([fetchAds(), fetchMembers(), fetchBlocked()]);
      setLoading(false);
    };
    init();
  }, [navigate, fetchAds, fetchMembers, fetchBlocked]);

  // Approval dialog state
  const [review, setReview] = useState<Ad | null>(null);
  const [saving, setSaving] = useState(false);
  const saveLock = useRef(false);
  const [approveBadge, setApproveBadge] = useState<string>("nra");
  const [approveCashback, setApproveCashback] = useState(false);
  const [scheduleAt, setScheduleAt] = useState<string>("");

  // Older submissions can have incomplete numbers. Never infer the missing digits.
  const saveContact = async () => {
    if (!repairAd || saveLock.current) return;
    const numbers = contactForSubmit(repairContact);
    if ("error" in numbers) {
      toast.error(numbers.error);
      return;
    }
    saveLock.current = true;
    setSaving(true);
    try {
      const { data, error } = await supabase.from("ads").update(numbers)
        .eq("id", repairAd.id).eq("status", repairAd.status)
        .eq("contact_phone", repairAd.contact_phone).eq("updated_at", repairAd.updated_at)
        .select(ADMIN_COLUMNS).maybeSingle();
      if (error) throw error;
      if (!data) {
        toast.error("This ad changed. Please review it again.");
        await fetchAds();
      } else {
        replaceAd(data);
        toast.success("Contact numbers updated");
      }
      setRepairAd(null);
    } catch {
      toast.error("Could not save the contact numbers. Please try again.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const openApproval = (ad: Ad) => {
    setReview(ad);
    setApproveBadge(ad.badge || "nra");
    setApproveCashback(ad.cashback);
    setScheduleAt(ad.status === "scheduled" ? scheduleInput(ad.scheduled_at) : "");
  };

  const savePublication = async () => {
    if (!review || saveLock.current) return;
    const when = scheduleAt ? scheduleInstant(scheduleAt) : null;
    if (scheduleAt && (!when || Date.parse(when) <= Date.now())) {
      toast.error("Schedule time must be in the future");
      return;
    }
    const now = new Date().toISOString();
    saveLock.current = true;
    setSaving(true);
    try {
      const { data, error } = await supabase.from("ads").update({
        rejection_reason: null, badge: approveBadge, cashback: approveCashback,
        ...(when
          ? { status: "scheduled", scheduled_at: when, approved_at: null }
          : { status: "approved", scheduled_at: null, approved_at: now, created_at: now }),
      })
        .eq("id", review.id).eq("status", review.status).eq("updated_at", review.updated_at)
        .select(ADMIN_COLUMNS).maybeSingle();

      if (error) {
        toast.error(error.message);
        return;
      }
      // A concurrent edit, publication or deletion must never undo a newer decision.
      if (!data) {
        toast.error("This ad changed or is no longer available. Please review it again.");
        setReview(null);
        await fetchAds();
        return;
      }
      replaceAd(data);
      toast.success(data.status === "scheduled" && data.scheduled_at
        ? "Scheduled for " + scheduleDisplay(data.scheduled_at)
        : "Ad approved");
      setReview(null);
    } catch {
      toast.error("Could not confirm the change. Check the ad and try again.");
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  };

  const handleReject = async () => {
    if (!rejectId) return;
    const { data, error } = await supabase.from("ads")
      .update({ status: "rejected", scheduled_at: null, rejection_reason: rejectReason.trim() || null })
      .eq("id", rejectId).eq("status", "pending").select(ADMIN_COLUMNS).maybeSingle();
    if (error) toast.error(error.message);
    else if (!data) {
      toast.error("This ad changed. Please review it again.");
      await fetchAds();
    } else {
      replaceAd(data);
      toast.success("Ad rejected");
    }
    setRejectId(null);
    setRejectReason("");
  };

  const handleDelete = async (id: string) => {
    const { error } = await supabase.from("ads").delete().eq("id", id);
    if (error) toast.error(error.message);
    else {
      readVersion.current++;
      setAds((prev) => prev.filter((a) => a.id !== id));
      toast.success("Ad deleted");
    }
  };

  const handleToggleVerified = async (id: string, verified: boolean) => {
    const { data, error } = await supabase.from("ads").update({ verified_member: verified }).eq("id", id).select(ADMIN_COLUMNS).single();
    if (error) toast.error(error.message);
    else {
      replaceAd(data);
      toast.success(verified ? "Marked as verified member" : "Verification removed");
    }
  };

  const handleBadge = async (id: string, badge: string) => {
    const { data, error } = await supabase.from("ads").update({ badge }).eq("id", id).select(ADMIN_COLUMNS).single();
    if (error) toast.error(error.message);
    else {
      replaceAd(data);
      toast.success("Label updated");
    }
  };

  const handleBlock = async (userId: string) => {
    const { error } = await supabase.from("blocked_users").insert({ user_id: userId, blocked_by: adminUserId });
    if (error) toast.error(error.message);
    else {
      setBlockedIds((prev) => new Set([...prev, userId]));
      setMembers((prev) => prev.map((m) => m.user_id === userId ? { ...m, is_blocked: true } : m));
      toast.success("User blocked");
    }
  };

  const handleUnblock = async (userId: string) => {
    const { error } = await supabase.from("blocked_users").delete().eq("user_id", userId);
    if (error) toast.error(error.message);
    else {
      setBlockedIds((prev) => { const s = new Set(prev); s.delete(userId); return s; });
      setMembers((prev) => prev.map((m) => m.user_id === userId ? { ...m, is_blocked: false } : m));
      toast.success("User unblocked");
    }
  };

  const uploadImage = async (file: File) => {
    const ext = file.name.split(".").pop();
    const path = `${adminUserId}/${Date.now()}-${Math.random().toString(36).slice(2)}.${ext}`;
    const { error: uploadError } = await supabase.storage.from("ad-images").upload(path, file);
    if (uploadError) throw uploadError;
    const { data: urlData } = supabase.storage.from("ad-images").getPublicUrl(path);
    return urlData.publicUrl;
  };

  const handleManualPost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!postTitle.trim() || !postDesc.trim() || !postCategory) {
      toast.error("Fill in all required fields");
      return;
    }
    const numbers = contactForSubmit(postContact, false);
    if ("error" in numbers) {
      toast.error(numbers.error);
      return;
    }
    setPosting(true);
    try {
      let mainImageUrl: string | null = null;
      const additionalUrls: string[] = [];

      if (postImages.length > 0) {
        const urls = await Promise.all(postImages.map((img) => uploadImage(img.file)));
        mainImageUrl = urls[postMainIndex];
        urls.forEach((url, i) => {
          if (i !== postMainIndex) additionalUrls.push(url);
        });
      }

      const { error } = await supabase.from("ads").insert({
        user_id: adminUserId,
        title: postTitle.trim(),
        description: postDesc.trim(),
        category: postCategory,
        ...numbers,
        image_url: mainImageUrl ?? "",
        additional_image_urls: additionalUrls,
        status: "approved",
      });
      if (error) throw error;
      toast.success("Ad posted and approved!");
      setPostTitle(""); setPostDesc(""); setPostCategory(""); setPostContact(emptyContact);
      setPostImages([]); setPostMainIndex(0);
      fetchAds();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not post the ad. Please try again.");
    } finally {
      setPosting(false);
    }
  };

  const filtered = ads.filter((a) => a.status === filter);

  if (!isAdmin) return null;

  return (
    <div className="min-h-screen bg-background p-4">
      <div className="max-w-5xl mx-auto">
        <Button variant="ghost" onClick={() => navigate("/")} className="mb-4">
          <ArrowLeft className="w-4 h-4 mr-2" /> Back to Home
        </Button>
        <h1 className="text-2xl font-bold mb-4">Admin Dashboard</h1>

        <Tabs defaultValue="ads">
          <TabsList className="mb-4">
            <TabsTrigger value="ads">Ads Management</TabsTrigger>
            <TabsTrigger value="members">Members</TabsTrigger>
            <TabsTrigger value="post">Post Ad</TabsTrigger>
          </TabsList>

          {/* TAB 1: Ads Management */}
          <TabsContent value="ads">
            <div className="flex gap-2 mb-4 flex-wrap">
              {(["pending", "approved", "scheduled", "rejected"] as const).map((s) => (
                <Button key={s} variant={filter === s ? "default" : "outline"} size="sm" onClick={() => setFilter(s)}>
                  {s === "pending" && <Clock className="w-3 h-3 mr-1" />}
                  {s === "approved" && <CheckCircle className="w-3 h-3 mr-1" />}
                  {s === "scheduled" && <Clock className="w-3 h-3 mr-1" />}
                  {s === "rejected" && <XCircle className="w-3 h-3 mr-1" />}
                  {s.charAt(0).toUpperCase() + s.slice(1)} ({ads.filter((a) => a.status === s).length})
                </Button>
              ))}
            </div>

            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : filtered.length === 0 ? (
              <p className="text-muted-foreground">No {filter} ads.</p>
            ) : (
              <div className="space-y-4">
                {filtered.map((ad) => (
                  <Card key={ad.id} className="border-border">
                    <CardContent className="p-4">
                      <div className="flex gap-4">
                        {ad.image_url && (
                          <img src={ad.image_url} alt={ad.title} className="w-28 h-28 rounded-md object-cover flex-shrink-0" />
                        )}
                        <div className="flex-1 min-w-0">
                          <h3 className="font-semibold text-foreground">{ad.title}</h3>
                          <p className="text-sm text-muted-foreground">{ad.category} · {new Date(ad.created_at).toLocaleDateString()}</p>
                          {ad.status === "scheduled" && ad.scheduled_at && (
                            <p className="text-xs text-primary mt-1 font-medium">
                              ⏰ Publishes at {scheduleDisplay(ad.scheduled_at)}
                            </p>
                          )}
                          <p className="text-sm text-muted-foreground mt-1 line-clamp-2">{ad.description}</p>
                          {ad.contact_phone && !internationalPhone(ad.contact_phone) && (
                            <button type="button" className="text-xs text-destructive mt-1 underline" onClick={() => {
                              setRepairContact({ phone: ad.contact_phone, whatsapp: ad.contact_whatsapp ?? "" });
                              setRepairAd(ad);
                            }}>Fix incomplete phone number</button>
                          )}

                          <div className="flex flex-wrap items-center gap-2 mt-3">
                            {(ad.status === "pending" || ad.status === "scheduled") && (
                              <>
                                <Button size="sm" onClick={() => openApproval(ad)}>
                                  <CheckCircle className="w-3 h-3 mr-1" /> {ad.status === "scheduled" ? "Approve / Reschedule" : "Approve"}
                                </Button>
                                {ad.status === "pending" && (
                                  <Button variant="outline" size="sm" className="text-destructive hover:text-destructive" onClick={() => setRejectId(ad.id)}>
                                    <XCircle className="w-3 h-3 mr-1" /> Reject
                                  </Button>
                                )}
                              </>
                            )}
                            <Button variant="destructive" size="sm" onClick={() => handleDelete(ad.id)}>
                              <Trash2 className="w-3 h-3 mr-1" /> Delete
                            </Button>
                            <Button
                              variant={ad.verified_member ? "default" : "outline"}
                              size="sm"
                              onClick={() => handleToggleVerified(ad.id, !ad.verified_member)}
                              className={ad.verified_member ? "bg-emerald-600 hover:bg-emerald-700" : ""}
                            >
                              <ShieldCheck className="w-3 h-3 mr-1" />
                              {ad.verified_member ? "Verified ✓" : "Verify Member"}
                            </Button>
                            <Select value={ad.badge || "nra"} onValueChange={(v) => handleBadge(ad.id, v)}>
                              <SelectTrigger className="w-32 h-8 text-xs">
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                <SelectItem value="super">Super Ad</SelectItem>
                                <SelectItem value="vip">VIP Ad</SelectItem>
                                <SelectItem value="nra">Normal</SelectItem>
                              </SelectContent>
                            </Select>
                          </div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 2: Members */}
          <TabsContent value="members">
            {loading ? (
              <p className="text-muted-foreground">Loading...</p>
            ) : members.length === 0 ? (
              <p className="text-muted-foreground">No members found.</p>
            ) : (
              <div className="space-y-3">
                {members.map((m) => (
                  <Card key={m.user_id} className="border-border">
                    <CardContent className="p-4 flex items-center justify-between">
                      <div>
                        <p className="text-sm font-mono text-foreground">{m.user_id.slice(0, 8)}...</p>
                        <p className="text-xs text-muted-foreground">{m.ad_count} ad{m.ad_count !== 1 ? "s" : ""} posted</p>
                      </div>
                      {m.is_blocked ? (
                        <Button variant="outline" size="sm" onClick={() => handleUnblock(m.user_id)}>
                          <ShieldCheck className="w-3 h-3 mr-1" /> Unblock
                        </Button>
                      ) : (
                        <Button variant="destructive" size="sm" onClick={() => handleBlock(m.user_id)}>
                          <ShieldBan className="w-3 h-3 mr-1" /> Block
                        </Button>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: Manual Post */}
          <TabsContent value="post">
            <Card className="border-border">
              <CardContent className="p-6">
                <h2 className="text-lg font-semibold mb-4 flex items-center gap-2">
                  <Send className="w-5 h-5 text-primary" /> Post Ad (Auto-Approved)
                </h2>
                <form onSubmit={handleManualPost} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="admin-title">Title *</Label>
                    <Input id="admin-title" placeholder="Ad title" value={postTitle} onChange={(e) => setPostTitle(e.target.value)} maxLength={200} required />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="admin-category">Category *</Label>
                    <Select value={postCategory} onValueChange={setPostCategory}>
                      <SelectTrigger><SelectValue placeholder="Select category" /></SelectTrigger>
                      <SelectContent>
                        {categories.map((c) => <SelectItem key={c} value={c}>{c}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="admin-desc">Description *</Label>
                    <Textarea id="admin-desc" placeholder="Description..." value={postDesc} onChange={(e) => setPostDesc(e.target.value)} maxLength={2000} rows={4} required />
                  </div>
                  <AdContactFields id="admin-phone" value={postContact} onChange={setPostContact} requirePhone={false} />
                  <MultiImageUpload
                    images={postImages}
                    onChange={setPostImages}
                    mainIndex={postMainIndex}
                    onMainIndexChange={setPostMainIndex}
                  />
                  <Button type="submit" className="w-full" disabled={posting}>
                    {posting ? "Posting..." : "Post Ad (Auto-Approved)"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <Dialog open={!!repairAd} onOpenChange={(open) => { if (!open && !saving) setRepairAd(null); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Fix incomplete phone number</DialogTitle>
              <DialogDescription>Confirm the contact numbers with the advertiser for “{repairAd?.title}” before saving.</DialogDescription>
            </DialogHeader>
            <AdContactFields id="repair-phone" value={repairContact} onChange={setRepairContact} />
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={saving} onClick={() => setRepairAd(null)}>Cancel</Button>
              <Button disabled={saving} onClick={saveContact}>Save numbers</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Approve Dialog */}
        <Dialog open={!!review} onOpenChange={(open) => { if (!open && !saving) setReview(null); }}>
          <DialogContent className="max-h-[90vh] overflow-y-auto">
            <DialogHeader><DialogTitle>Approve or Schedule Ad</DialogTitle></DialogHeader>
            <div className="space-y-4">
              {review && (review.contact_phone || review.contact_whatsapp) && (
                <p className="text-sm text-muted-foreground break-words">
                  Call {review.contact_phone || "—"} · WhatsApp {review.contact_whatsapp || review.contact_phone}
                </p>
              )}
              <div className="space-y-2">
                <Label>Ad Label</Label>
                <Select value={approveBadge} onValueChange={setApproveBadge}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="super">Super Ad</SelectItem>
                    <SelectItem value="vip">VIP Ad</SelectItem>
                    <SelectItem value="nra">Normal Ad</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="cashback-check"
                  checked={approveCashback}
                  onChange={(e) => setApproveCashback(e.target.checked)}
                  className="h-4 w-4 rounded border-primary text-primary focus:ring-primary"
                />
                <Label htmlFor="cashback-check">Money Back Guaranteed</Label>
              </div>
              <div className="space-y-2 pt-2 border-t border-border">
                <Label htmlFor="schedule-at">Schedule publish time (Sri Lanka)</Label>
                <Input
                  id="schedule-at"
                  type="datetime-local"
                  disabled={saving}
                  value={scheduleAt}
                  onChange={(e) => setScheduleAt(e.target.value)}
                />
                <DialogDescription className="text-xs text-muted-foreground">Leave empty to approve now. Set a future time to publish automatically, even with this page closed.</DialogDescription>
              </div>
            </div>
            <DialogFooter className="gap-2">
              <Button variant="outline" disabled={saving} onClick={() => setReview(null)}>Cancel</Button>
              {scheduleAt ? (
                <Button disabled={saving} onClick={savePublication}>
                  <Clock className="w-3 h-3 mr-1" /> Schedule
                </Button>
              ) : (
                <Button disabled={saving} onClick={savePublication}>Approve Now</Button>
              )}
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {/* Reject Dialog */}
        <Dialog open={!!rejectId} onOpenChange={(open) => { if (!open) { setRejectId(null); setRejectReason(""); } }}>
          <DialogContent>
            <DialogHeader><DialogTitle>Reject Ad</DialogTitle></DialogHeader>
            <Textarea placeholder="Reason for rejection (optional)..." value={rejectReason} onChange={(e) => setRejectReason(e.target.value)} rows={3} />
            <DialogFooter>
              <Button variant="outline" onClick={() => setRejectId(null)}>Cancel</Button>
              <Button variant="destructive" onClick={handleReject}>Reject</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
};

export default AdminAds;
