"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import {
  Palette,
  Layers,
  Users,
  Link2,
  AlertTriangle,
  Upload,
  Image as ImageIcon,
  Check,
  Loader2,
  Trash2,
  Archive,
  Copy,
  Clock,
  Shield,
  ShieldAlert,
  ArrowLeft,
  RefreshCw,
  UserCheck,
  UserX,
  MessageSquare,
  User,
  Radio,
  Briefcase,
  Wrench,
  Headphones,
  Calendar,
  AlertCircle,
  Sparkles,
  Globe,
  Lock,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { useAuthStore } from "@/lib/store/auth-store";
import {
  collectionsApi,
  CollectionMemberItem,
  CollectionInviteResponse,
} from "@/lib/api/collections";
import { toast } from "sonner";
import { DEFAULT_MODULES } from "@/components/workspace/create-collection-modal";

const THEME_COLORS = [
  { label: "Indigo", value: "#4F46E5", bgClass: "bg-indigo-600" },
  { label: "Emerald", value: "#10B981", bgClass: "bg-emerald-600" },
  { label: "Sky", value: "#0284C7", bgClass: "bg-sky-600" },
  { label: "Purple", value: "#9333EA", bgClass: "bg-purple-600" },
  { label: "Rose", value: "#E11D48", bgClass: "bg-rose-600" },
  { label: "Amber", value: "#D97706", bgClass: "bg-amber-600" },
];

export default function WorkspaceSettingsPage() {
  const params = useParams();
  const router = useRouter();
  const workspaceSlug = (params?.workspace as string) || "";

  const { user } = useAuthStore();
  const {
    collections,
    activeCollection,
    updateCollectionInStore,
    removeCollectionFromStore,
    loadCollections,
  } = useWorkspaceStore();

  const [activeTab, setActiveTab] = React.useState<
    "branding" | "modules" | "members" | "invites" | "danger"
  >("branding");

  // Matched collection
  const collection =
    collections.find(
      (c) => c.collectionName.toLowerCase().trim() === workspaceSlug.toLowerCase()
    ) || activeCollection;

  // Permissions check
  const isOwner =
    collection?.role?.toLowerCase() === "owner" ||
    collection?.createdBy === user?.id;
  const isAdmin = collection?.role?.toLowerCase() === "admin";
  const canManage = isOwner || isAdmin;

  // ─── Branding Tab States ──────────────────────────────────────────────────
  const [displayName, setDisplayName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [themeColor, setThemeColor] = React.useState("#4F46E5");
  const [visibility, setVisibility] = React.useState<
    "public" | "private" | "request_to_join"
  >("public");
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = React.useState<string | null>(null);
  const [bannerFile, setBannerFile] = React.useState<File | null>(null);
  const [isSavingBranding, setIsSavingBranding] = React.useState(false);

  const avatarInputRef = React.useRef<HTMLInputElement>(null);
  const bannerInputRef = React.useRef<HTMLInputElement>(null);

  // ─── Modules Tab States ───────────────────────────────────────────────────
  const [selectedModules, setSelectedModules] = React.useState<string[]>([]);
  const [isSavingModules, setIsSavingModules] = React.useState(false);

  // ─── Members Tab States ───────────────────────────────────────────────────
  const [members, setMembers] = React.useState<CollectionMemberItem[]>([]);
  const [isLoadingMembers, setIsLoadingMembers] = React.useState(false);
  const [memberSearch, setMemberSearch] = React.useState("");
  const [updatingMemberId, setUpdatingMemberId] = React.useState<number | null>(null);

  // ─── Invites Tab States ───────────────────────────────────────────────────
  const [invites, setInvites] = React.useState<CollectionInviteResponse[]>([]);
  const [isLoadingInvites, setIsLoadingInvites] = React.useState(false);
  const [inviteRole, setInviteRole] = React.useState("user");
  const [inviteMaxUses, setInviteMaxUses] = React.useState<number | "">(50);
  const [inviteExpiresHours, setInviteExpiresHours] = React.useState<number | "">(168);
  const [isCreatingInvite, setIsCreatingInvite] = React.useState(false);
  const [copiedCode, setCopiedCode] = React.useState<string | null>(null);

  // ─── Danger Tab States ────────────────────────────────────────────────────
  const [deleteConfirmInput, setDeleteConfirmInput] = React.useState("");
  const [isArchiving, setIsArchiving] = React.useState(false);
  const [isDeleting, setIsDeleting] = React.useState(false);

  // Sync state when collection is loaded/changed
  React.useEffect(() => {
    if (collection) {
      setDisplayName(collection.displayName || collection.collectionName);
      setDescription(collection.description || "");
      setThemeColor(collection.themeColor || "#4F46E5");
      setVisibility(
        (collection.visibility as "public" | "private" | "request_to_join") || "public"
      );
      setAvatarPreview(collection.avatarUrl || null);
      setBannerPreview(collection.bannerUrl || null);
      setSelectedModules(collection.properties || ["Chat", "Profile"]);
    }
  }, [collection]);

  // Load members when members tab is active
  React.useEffect(() => {
    if (activeTab === "members" && collection?.id) {
      loadMembers();
    }
  }, [activeTab, collection?.id]);

  // Load invites when invites tab is active
  React.useEffect(() => {
    if (activeTab === "invites" && collection?.id) {
      loadInvites();
    }
  }, [activeTab, collection?.id]);

  const loadMembers = async () => {
    if (!collection?.id) return;
    setIsLoadingMembers(true);
    try {
      const data = await collectionsApi.getCollectionMembers(collection.id);
      setMembers(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load collection members");
    } finally {
      setIsLoadingMembers(false);
    }
  };

  const loadInvites = async () => {
    if (!collection?.id) return;
    setIsLoadingInvites(true);
    try {
      const data = await collectionsApi.getInvites(collection.id);
      setInvites(Array.isArray(data) ? data : []);
    } catch (err: any) {
      toast.error(err.message || "Failed to load invites");
    } finally {
      setIsLoadingInvites(false);
    }
  };

  // ─── Avatar & Banner File Handlers ────────────────────────────────────────
  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleBannerChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setBannerFile(file);
      setBannerPreview(URL.createObjectURL(file));
    }
  };

  // ─── Save Branding ────────────────────────────────────────────────────────
  const handleSaveBranding = async () => {
    if (!collection?.id) return;
    setIsSavingBranding(true);
    try {
      // 1. Update text metadata
      await collectionsApi.updateCollection(collection.id, {
        display_name: displayName.trim(),
        description: description.trim(),
        theme_color: themeColor,
        visibility,
      });

      let updatedAvatarUrl = collection.avatarUrl;
      let updatedBannerUrl = collection.bannerUrl;

      // 2. Upload avatar if selected
      if (avatarFile) {
        try {
          const res = await collectionsApi.uploadAvatar(collection.id, avatarFile);
          if (res?.url) updatedAvatarUrl = res.url;
        } catch (uploadErr: any) {
          toast.error("Saved settings, but avatar upload failed: " + uploadErr.message);
        }
      }

      // 3. Upload banner if selected
      if (bannerFile) {
        try {
          const res = await collectionsApi.uploadBanner(collection.id, bannerFile);
          if (res?.url) updatedBannerUrl = res.url;
        } catch (uploadErr: any) {
          toast.error("Saved settings, but cover upload failed: " + uploadErr.message);
        }
      }

      updateCollectionInStore(collection.id, {
        displayName: displayName.trim(),
        description: description.trim(),
        themeColor,
        visibility,
        avatarUrl: updatedAvatarUrl,
        bannerUrl: updatedBannerUrl,
      });

      toast.success("Workspace branding saved successfully!");
      setAvatarFile(null);
      setBannerFile(null);
    } catch (err: any) {
      toast.error(err.message || "Failed to update branding");
    } finally {
      setIsSavingBranding(false);
    }
  };

  // ─── Module Toggling ──────────────────────────────────────────────────────
  const toggleModule = (key: string) => {
    if (key === "Profile") return; // Profile is mandatory
    const modConfig = DEFAULT_MODULES.find((m) => m.key === key);
    if (modConfig?.disabled) {
      toast.info("This module is currently in development and coming soon.");
      return;
    }

    if (selectedModules.includes(key)) {
      setSelectedModules(selectedModules.filter((m) => m !== key));
    } else {
      setSelectedModules([...selectedModules, key]);
    }
  };

  const handleSaveModules = async () => {
    if (!collection?.id) return;
    setIsSavingModules(true);
    try {
      const finalModules = Array.from(new Set(["Profile", ...selectedModules]));
      await collectionsApi.updateCollection(collection.id, {
        properties: finalModules,
      });

      updateCollectionInStore(collection.id, {
        properties: finalModules,
      });

      toast.success("Active workspace modules updated!");
    } catch (err: any) {
      toast.error(err.message || "Failed to update modules");
    } finally {
      setIsSavingModules(false);
    }
  };

  // ─── Member Role & Removal ────────────────────────────────────────────────
  const handleUpdateRole = async (userId: number, newRole: string) => {
    if (!collection?.id) return;
    setUpdatingMemberId(userId);
    try {
      await collectionsApi.updateMemberRole(collection.id, userId, newRole);
      setMembers((prev) =>
        prev.map((m) => (m.user_id === userId ? { ...m, role: newRole } : m))
      );
      toast.success("Member role updated");
    } catch (err: any) {
      toast.error(err.message || "Failed to change member role");
    } finally {
      setUpdatingMemberId(null);
    }
  };

  const handleRemoveMember = async (userId: number, memberName: string) => {
    if (!collection?.id) return;
    if (!confirm(`Are you sure you want to remove ${memberName} from this collection?`)) {
      return;
    }

    setUpdatingMemberId(userId);
    try {
      await collectionsApi.removeMember(collection.id, userId);
      setMembers((prev) => prev.filter((m) => m.user_id !== userId));
      toast.success(`${memberName} has been removed from the collection`);
    } catch (err: any) {
      toast.error(err.message || "Failed to remove member");
    } finally {
      setUpdatingMemberId(null);
    }
  };

  // ─── Create & Revoke Invites ──────────────────────────────────────────────
  const handleCreateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!collection?.id) return;
    setIsCreatingInvite(true);
    try {
      const newInvite = await collectionsApi.createInvite(collection.id, {
        role: inviteRole,
        max_uses: inviteMaxUses === "" ? null : Number(inviteMaxUses),
        expires_in_hours: inviteExpiresHours === "" ? null : Number(inviteExpiresHours),
      });

      toast.success("Invitation link generated!");
      setInvites((prev) => [newInvite, ...prev]);
    } catch (err: any) {
      toast.error(err.message || "Failed to create invite link");
    } finally {
      setIsCreatingInvite(false);
    }
  };

  const handleRevokeInvite = async (inviteId: number | string) => {
    if (!collection?.id) return;
    try {
      await collectionsApi.deleteInvite(collection.id, inviteId);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      toast.success("Invite link revoked");
    } catch (err: any) {
      toast.error(err.message || "Failed to revoke invite");
    }
  };

  const handleCopyInvite = (code: string) => {
    const url =
      typeof window !== "undefined"
        ? `${window.location.origin}/invite/${code}`
        : code;
    navigator.clipboard.writeText(url);
    setCopiedCode(code);
    toast.success("Invite link copied to clipboard!");
    setTimeout(() => setCopiedCode(null), 2000);
  };

  // ─── Archive & Delete ─────────────────────────────────────────────────────
  const handleArchive = async () => {
    if (!collection?.id) return;
    if (
      !confirm(
        `Are you sure you want to archive "${collection.displayName || collection.collectionName}"? It will become read-only.`
      )
    ) {
      return;
    }

    setIsArchiving(true);
    try {
      await collectionsApi.archiveCollection(collection.id, false);
      updateCollectionInStore(collection.id, { status: "archived" });
      toast.success("Workspace archived");
      router.push("/workspace");
    } catch (err: any) {
      toast.error(err.message || "Failed to archive collection");
    } finally {
      setIsArchiving(false);
    }
  };

  const handleDelete = async () => {
    if (!collection?.id) return;
    if (deleteConfirmInput.trim() !== collection.collectionName.toLowerCase()) {
      toast.error(`Please type "${collection.collectionName}" to confirm deletion`);
      return;
    }

    setIsDeleting(true);
    try {
      await collectionsApi.archiveCollection(collection.id, true);
      removeCollectionFromStore(collection.id);
      toast.success(`Collection "${collection.collectionName}" permanently deleted`);
      router.push("/workspace");
    } catch (err: any) {
      toast.error(err.message || "Failed to delete collection");
    } finally {
      setIsDeleting(false);
    }
  };

  // Guard: If not an owner/admin
  if (collection && !canManage) {
    return (
      <div className="flex-1 p-6 md:p-12 flex flex-col items-center justify-center text-center">
        <div className="h-16 w-16 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mb-4">
          <ShieldAlert className="h-8 w-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 mb-1">Access Restricted</h2>
        <p className="text-sm text-slate-500 max-w-md mb-6">
          You need Owner or Administrator permissions to configure workspace branding,
          modules, and membership.
        </p>
        <Button onClick={() => router.back()} variant="outline" className="gap-2">
          <ArrowLeft className="h-4 w-4" /> Go Back
        </Button>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-50 min-h-screen">
      {/* Hidden File Inputs */}
      <input
        ref={avatarInputRef}
        type="file"
        accept="image/*"
        onChange={handleAvatarChange}
        className="hidden"
      />
      <input
        ref={bannerInputRef}
        type="file"
        accept="image/*"
        onChange={handleBannerChange}
        className="hidden"
      />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        {/* Top Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <button
              onClick={() => router.back()}
              className="p-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-600 cursor-pointer"
              title="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>

            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt="Workspace Logo"
                className="h-12 w-12 rounded-xl object-cover border border-slate-200 shadow-2xs"
              />
            ) : (
              <div
                className="h-12 w-12 rounded-xl text-white font-bold flex items-center justify-center shadow-2xs text-lg"
                style={{ backgroundColor: themeColor }}
              >
                {(displayName || workspaceSlug).charAt(0).toUpperCase()}
              </div>
            )}

            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl font-bold text-slate-900">
                  {displayName || workspaceSlug}
                </h1>
                <Badge
                  variant="outline"
                  className="bg-indigo-50 text-indigo-700 border-indigo-200 text-[10px] uppercase font-bold"
                >
                  {isOwner ? "Owner" : "Admin"}
                </Badge>
              </div>
              <p className="text-xs text-slate-500 font-mono">
                slug: {collection?.collectionName || workspaceSlug}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => router.push(`/workspace/${workspaceSlug}`)}
              className="text-xs font-semibold h-9"
            >
              Open Workspace
            </Button>
          </div>
        </div>

        {/* Navigation Tabs Bar */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-slate-200 pb-2">
          {[
            { id: "branding", label: "Branding & Details", icon: Palette },
            { id: "modules", label: "Feature Modules", icon: Layers },
            { id: "members", label: "Members & Roles", icon: Users },
            { id: "invites", label: "Invite Links", icon: Link2 },
            { id: "danger", label: "Danger Zone", icon: AlertTriangle },
          ].map((tab) => {
            const TabIcon = tab.icon;
            const isActive = activeTab === tab.id;
            const isDanger = tab.id === "danger";

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  isActive
                    ? isDanger
                      ? "bg-rose-50 text-rose-700 border border-rose-200 font-bold shadow-2xs"
                      : "bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold shadow-2xs"
                    : isDanger
                    ? "text-rose-600 hover:bg-rose-50/60"
                    : "text-slate-600 hover:text-slate-900 hover:bg-white"
                }`}
              >
                <TabIcon className="h-4 w-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* ─── TAB 1: BRANDING & DETAILS ───────────────────────────────────── */}
        {activeTab === "branding" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
            <div>
              <h2 className="text-base font-bold text-slate-900">Workspace Identity</h2>
              <p className="text-xs text-slate-500">
                Customize your workspace visual style, logo, banner, and public visibility.
              </p>
            </div>

            {/* Logo and Cover Banner Picker */}
            <div className="space-y-2">
              <label className="text-xs font-bold text-slate-700">Logo & Cover Image</label>
              <div className="flex flex-col sm:flex-row items-stretch gap-4">
                {/* Logo */}
                <div
                  onClick={() => avatarInputRef.current?.click()}
                  className="h-24 w-24 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-500 flex flex-col items-center justify-center cursor-pointer overflow-hidden relative group bg-slate-50 transition-colors shrink-0"
                >
                  {avatarPreview ? (
                    <img
                      src={avatarPreview}
                      alt="Logo preview"
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center text-slate-400 group-hover:text-indigo-600">
                      <Upload className="h-6 w-6" />
                      <span className="text-[10px] font-semibold mt-1">Upload Logo</span>
                    </div>
                  )}
                </div>

                {/* Cover Banner */}
                <div
                  onClick={() => bannerInputRef.current?.click()}
                  className="flex-1 h-24 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-500 flex items-center justify-center cursor-pointer overflow-hidden relative group bg-slate-50 transition-colors px-4"
                >
                  {bannerPreview ? (
                    <img
                      src={bannerPreview}
                      alt="Cover preview"
                      className="h-full w-full object-cover rounded-xl"
                    />
                  ) : (
                    <div className="flex items-center gap-2 text-slate-400 group-hover:text-indigo-600">
                      <ImageIcon className="h-6 w-6" />
                      <span className="text-xs font-semibold">Upload Cover Banner</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Display Name & Slug */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Display Name</label>
                <Input
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="e.g. Design Systems"
                  className="rounded-xl border-slate-200 text-sm"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>URL Slug</span>
                  <span className="text-[10px] text-slate-400">Database key</span>
                </label>
                <Input
                  value={collection?.collectionName || ""}
                  disabled
                  className="rounded-xl border-slate-200 bg-slate-50 font-mono text-sm text-slate-500"
                />
              </div>
            </div>

            {/* Description */}
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-700">Workspace Description</label>
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                rows={3}
                placeholder="Describe this collection purpose..."
                className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-hidden focus:ring-2 focus:ring-indigo-600 focus:border-transparent transition-all"
              />
            </div>

            {/* Theme Color & Visibility */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-100">
              {/* Color Swatches */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Branding Accent Color</span>
                </label>
                <div className="flex items-center gap-2.5">
                  {THEME_COLORS.map((col) => (
                    <button
                      key={col.value}
                      type="button"
                      onClick={() => setThemeColor(col.value)}
                      className={`h-8 w-8 rounded-full ${col.bgClass} flex items-center justify-center transition-transform hover:scale-110 cursor-pointer ${
                        themeColor === col.value ? "ring-2 ring-offset-2 ring-slate-900" : ""
                      }`}
                    >
                      {themeColor === col.value && (
                        <Check className="h-4 w-4 text-white stroke-[3]" />
                      )}
                    </button>
                  ))}
                </div>
              </div>

              {/* Visibility Options */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Shield className="h-3.5 w-3.5 text-indigo-600" />
                  <span>Workspace Privacy</span>
                </label>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibility("public")}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      visibility === "public"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Globe className="h-3.5 w-3.5" />
                    <span>Public</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility("private")}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      visibility === "private"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    <span>Private</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibility("request_to_join")}
                    className={`px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      visibility === "request_to_join"
                        ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                        : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Request</span>
                  </button>
                </div>
              </div>
            </div>

            {/* Save Button */}
            <div className="pt-4 flex justify-end">
              <Button
                onClick={handleSaveBranding}
                disabled={isSavingBranding}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold px-6 h-10 shadow-xs gap-2"
              >
                {isSavingBranding && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Save Branding Changes</span>
              </Button>
            </div>
          </div>
        )}

        {/* ─── TAB 2: FEATURE MODULES ─────────────────────────────────────── */}
        {activeTab === "modules" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-bold text-slate-900">Active Feature Modules</h2>
                <p className="text-xs text-slate-500">
                  Toggle database features on or off. Enabling features provisions dynamic tables.
                </p>
              </div>

              <Badge
                variant="outline"
                className="bg-emerald-50 text-emerald-700 border-emerald-200 text-xs font-semibold self-start sm:self-auto"
              >
                Smart Table Sync Active
              </Badge>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              {DEFAULT_MODULES.map((mod) => {
                const Icon = mod.icon;
                const isChecked = selectedModules.includes(mod.key);
                const isMandatory = mod.required;
                const isDisabled = mod.disabled;

                return (
                  <div
                    key={mod.key}
                    onClick={() => !isDisabled && toggleModule(mod.key)}
                    className={`p-3.5 rounded-2xl border flex items-center justify-between transition-all select-none ${
                      isDisabled
                        ? "border-slate-200 bg-slate-50/70 opacity-60 cursor-not-allowed text-slate-400"
                        : isChecked
                        ? "border-indigo-300 bg-indigo-50/30 text-indigo-900 cursor-pointer shadow-2xs"
                        : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`p-2 rounded-xl shrink-0 ${
                          isDisabled
                            ? "bg-slate-100 text-slate-400"
                            : isChecked
                            ? "bg-indigo-100 text-indigo-600"
                            : "bg-slate-100 text-slate-500"
                        }`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <p className="text-xs font-bold truncate">{mod.label}</p>
                          {mod.comingSoon && (
                            <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 shrink-0">
                              Coming Soon
                            </span>
                          )}
                          {isMandatory && (
                            <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 shrink-0">
                              Required
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {mod.desc}
                        </p>
                      </div>
                    </div>

                    <input
                      type="checkbox"
                      checked={isChecked}
                      disabled={isMandatory || isDisabled}
                      onChange={() => {}}
                      className="h-4 w-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500 disabled:opacity-40 shrink-0"
                    />
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-3.5 flex items-start gap-2.5">
              <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-relaxed">
                <strong>Data note:</strong> Disabling a module removes access from members,
                while backend data retention policies apply. Enabling new modules creates
                standard tables automatically.
              </p>
            </div>

            <div className="pt-2 flex justify-end">
              <Button
                onClick={handleSaveModules}
                disabled={isSavingModules}
                className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold px-6 h-10 shadow-xs gap-2"
              >
                {isSavingModules && <Loader2 className="h-4 w-4 animate-spin" />}
                <span>Apply Module Changes</span>
              </Button>
            </div>
          </div>
        )}

        {/* ─── TAB 3: MEMBERS & ROLES ─────────────────────────────────────── */}
        {activeTab === "members" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-6 shadow-2xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-slate-900">Workspace Members</h2>
                <p className="text-xs text-slate-500">
                  Manage team roles, permissions, or remove members from this collection.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={loadMembers}
                  disabled={isLoadingMembers}
                  className="h-9 gap-1.5 text-xs rounded-xl"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isLoadingMembers ? "animate-spin" : ""}`}
                  />
                  <span>Refresh</span>
                </Button>
              </div>
            </div>

            {/* Search Filter */}
            <div className="max-w-md">
              <Input
                placeholder="Search by name, email, or username..."
                value={memberSearch}
                onChange={(e) => setMemberSearch(e.target.value)}
                className="rounded-xl border-slate-200 text-xs"
              />
            </div>

            {/* Members Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 text-slate-600 uppercase text-[10px] font-bold border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4">Member</th>
                    <th className="py-3 px-4">Role</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {isLoadingMembers ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-slate-400">
                        <Loader2 className="h-6 w-6 animate-spin mx-auto mb-2 text-indigo-600" />
                        <span>Loading members...</span>
                      </td>
                    </tr>
                  ) : members.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-12 text-center text-slate-400">
                        <Users className="h-8 w-8 mx-auto mb-2 text-slate-300" />
                        <span>No other members found in this collection.</span>
                      </td>
                    </tr>
                  ) : (
                    members
                      .filter((m) => {
                        if (!memberSearch.trim()) return true;
                        const query = memberSearch.toLowerCase();
                        return (
                          m.full_name?.toLowerCase().includes(query) ||
                          m.display_name?.toLowerCase().includes(query) ||
                          m.username?.toLowerCase().includes(query) ||
                          m.email?.toLowerCase().includes(query)
                        );
                      })
                      .map((mem) => {
                        const isSelf = mem.user_id === user?.id;
                        const isTargetOwner = mem.role?.toLowerCase() === "owner";
                        const canModify = canManage && !isSelf && (!isTargetOwner || isOwner);

                        return (
                          <tr key={mem.id || mem.user_id} className="hover:bg-slate-50/60">
                            <td className="py-3 px-4">
                              <div className="flex items-center gap-3">
                                {mem.avatar_url ? (
                                  <img
                                    src={mem.avatar_url}
                                    alt=""
                                    className="h-8 w-8 rounded-full object-cover border border-slate-200"
                                  />
                                ) : (
                                  <div className="h-8 w-8 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                                    {(mem.display_name || mem.username || "U")
                                      .charAt(0)
                                      .toUpperCase()}
                                  </div>
                                )}
                                <div>
                                  <p className="font-bold text-slate-900">
                                    {mem.display_name || mem.full_name || mem.username || `User ${mem.user_id}`}
                                    {isSelf && (
                                      <span className="ml-1 text-[10px] text-slate-400 font-normal">
                                        (You)
                                      </span>
                                    )}
                                  </p>
                                  <p className="text-[10px] text-slate-400 font-mono">
                                    {mem.email || `@${mem.username || mem.user_id}`}
                                  </p>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-4">
                              {canModify ? (
                                <select
                                  value={mem.role}
                                  disabled={updatingMemberId === mem.user_id}
                                  onChange={(e) =>
                                    handleUpdateRole(mem.user_id, e.target.value)
                                  }
                                  className="rounded-lg border border-slate-200 text-xs font-semibold px-2 py-1 bg-white focus:outline-hidden focus:ring-1 focus:ring-indigo-600"
                                >
                                  <option value="owner">Owner</option>
                                  <option value="admin">Admin</option>
                                  <option value="user">Member</option>
                                  <option value="viewer">Viewer</option>
                                </select>
                              ) : (
                                <Badge
                                  variant="outline"
                                  className="text-[10px] uppercase font-bold bg-slate-50 border-slate-200 text-slate-700"
                                >
                                  {mem.role}
                                </Badge>
                              )}
                            </td>

                            <td className="py-3 px-4">
                              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-600">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                                Active
                              </span>
                            </td>

                            <td className="py-3 px-4 text-right">
                              {canModify && (
                                <button
                                  onClick={() =>
                                    handleRemoveMember(
                                      mem.user_id,
                                      mem.display_name || mem.username || "this member"
                                    )
                                  }
                                  disabled={updatingMemberId === mem.user_id}
                                  className="text-slate-400 hover:text-rose-600 p-1.5 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                                  title="Remove Member"
                                >
                                  <UserX className="h-4 w-4" />
                                </button>
                              )}
                            </td>
                          </tr>
                        );
                      })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ─── TAB 4: INVITES ─────────────────────────────────────────────── */}
        {activeTab === "invites" && (
          <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 space-y-8 shadow-2xs">
            <div>
              <h2 className="text-base font-bold text-slate-900">Workspace Invitations</h2>
              <p className="text-xs text-slate-500">
                Generate join links with customizable roles, usage limits, and expiration.
              </p>
            </div>

            {/* Create Invite Form */}
            <form
              onSubmit={handleCreateInvite}
              className="p-5 rounded-2xl border border-indigo-100 bg-indigo-50/30 space-y-4"
            >
              <h3 className="text-xs font-bold text-indigo-950 uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles className="h-4 w-4 text-indigo-600" />
                <span>Create New Invite Link</span>
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700">Assigned Role</label>
                  <select
                    value={inviteRole}
                    onChange={(e) => setInviteRole(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold bg-white"
                  >
                    <option value="user">Member (Default)</option>
                    <option value="viewer">Viewer (Read-Only)</option>
                    <option value="admin">Admin</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700">Max Uses</label>
                  <Input
                    type="number"
                    min={1}
                    value={inviteMaxUses}
                    onChange={(e) =>
                      setInviteMaxUses(e.target.value ? Number(e.target.value) : "")
                    }
                    placeholder="Unlimited if empty"
                    className="rounded-xl border-slate-200 text-xs bg-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-[11px] font-bold text-slate-700">
                    Expires In (Hours)
                  </label>
                  <Input
                    type="number"
                    min={1}
                    value={inviteExpiresHours}
                    onChange={(e) =>
                      setInviteExpiresHours(e.target.value ? Number(e.target.value) : "")
                    }
                    placeholder="e.g. 168 (7 days)"
                    className="rounded-xl border-slate-200 text-xs bg-white"
                  />
                </div>
              </div>

              <div className="flex justify-end pt-1">
                <Button
                  type="submit"
                  disabled={isCreatingInvite}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold px-4 h-9 shadow-xs gap-1.5"
                >
                  {isCreatingInvite && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  <span>Generate Link</span>
                </Button>
              </div>
            </form>

            {/* Active Invites List */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wider">
                  Active Links ({invites.length})
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={loadInvites}
                  disabled={isLoadingInvites}
                  className="h-8 text-xs gap-1 text-slate-500"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoadingInvites ? "animate-spin" : ""}`}
                  />
                  <span>Refresh</span>
                </Button>
              </div>

              {isLoadingInvites ? (
                <div className="py-8 text-center text-slate-400">
                  <Loader2 className="h-5 w-5 animate-spin mx-auto mb-2 text-indigo-600" />
                  <span className="text-xs">Loading invites...</span>
                </div>
              ) : invites.length === 0 ? (
                <div className="py-8 text-center text-slate-400 border border-dashed border-slate-200 rounded-xl">
                  <Link2 className="h-6 w-6 mx-auto mb-1 text-slate-300" />
                  <p className="text-xs font-medium">No active invites. Create one above.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {invites.map((inv) => {
                    const isCopied = copiedCode === inv.invite_code;

                    return (
                      <div
                        key={inv.id || inv.invite_code}
                        className="p-3.5 rounded-xl border border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:border-slate-300 transition-colors"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs font-bold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded-md">
                              {inv.invite_code}
                            </span>
                            <Badge
                              variant="outline"
                              className="text-[10px] uppercase font-bold text-slate-600 bg-slate-50"
                            >
                              Role: {inv.role}
                            </Badge>
                          </div>
                          <div className="flex items-center gap-3 text-[11px] text-slate-400 mt-1">
                            <span>
                              Uses: <strong>{inv.uses_count || 0}</strong>
                              {inv.max_uses ? ` / ${inv.max_uses}` : " (unlimited)"}
                            </span>
                            {inv.expires_at && (
                              <span className="flex items-center gap-1">
                                <Clock className="h-3 w-3" />
                                Expires: {new Date(inv.expires_at).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleCopyInvite(inv.invite_code)}
                            className="h-8 text-xs font-semibold gap-1.5 rounded-lg"
                          >
                            {isCopied ? (
                              <Check className="h-3.5 w-3.5 text-emerald-600" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-slate-500" />
                            )}
                            <span>{isCopied ? "Copied" : "Copy Link"}</span>
                          </Button>

                          {inv.id && (
                            <button
                              onClick={() => handleRevokeInvite(inv.id!)}
                              className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="Revoke Invite"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ─── TAB 5: DANGER ZONE ─────────────────────────────────────────── */}
        {activeTab === "danger" && (
          <div className="bg-white rounded-2xl border border-rose-200 p-6 sm:p-8 space-y-8 shadow-2xs">
            <div>
              <h2 className="text-base font-bold text-rose-700 flex items-center gap-2">
                <AlertTriangle className="h-5 w-5" />
                <span>Workspace Danger Zone</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Destructive actions affecting your workspace, active tables, and all member data.
              </p>
            </div>

            {/* Archive Section */}
            <div className="p-5 rounded-2xl border border-amber-200 bg-amber-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-xs font-bold text-amber-900">Archive This Workspace</h3>
                <p className="text-[11px] text-amber-700 max-w-lg mt-0.5">
                  Make this workspace read-only. Members cannot send new messages or create posts,
                  but existing data is preserved.
                </p>
              </div>

              <Button
                variant="outline"
                onClick={handleArchive}
                disabled={isArchiving || collection?.status === "archived"}
                className="border-amber-300 text-amber-900 hover:bg-amber-100/60 rounded-xl text-xs font-semibold h-9 shrink-0 gap-1.5"
              >
                {isArchiving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Archive className="h-3.5 w-3.5" />
                )}
                <span>
                  {collection?.status === "archived" ? "Archived" : "Archive Workspace"}
                </span>
              </Button>
            </div>

            {/* Delete Section */}
            <div className="p-5 rounded-2xl border border-rose-200 bg-rose-50/30 space-y-4">
              <div>
                <h3 className="text-xs font-bold text-rose-900">Permanently Delete Workspace</h3>
                <p className="text-[11px] text-rose-700 max-w-lg mt-0.5">
                  ⚠️ This action cannot be undone. It drops all dynamic database tables,
                  channels, feeds, and associated files permanently.
                </p>
              </div>

              <div className="space-y-2 pt-2">
                <label className="text-[11px] font-bold text-slate-700">
                  Type{" "}
                  <code className="px-1.5 py-0.5 rounded-md bg-rose-100 text-rose-900 font-mono">
                    {collection?.collectionName}
                  </code>{" "}
                  to confirm:
                </label>
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <Input
                    placeholder={collection?.collectionName}
                    value={deleteConfirmInput}
                    onChange={(e) => setDeleteConfirmInput(e.target.value)}
                    className="rounded-xl border-rose-300 bg-white font-mono text-xs max-w-xs focus-visible:ring-rose-500"
                  />
                  <Button
                    onClick={handleDelete}
                    disabled={
                      isDeleting ||
                      deleteConfirmInput.trim() !== collection?.collectionName?.toLowerCase()
                    }
                    className="bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold px-4 h-9 shadow-xs gap-1.5 disabled:opacity-50"
                  >
                    {isDeleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>Delete Entire Workspace</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
