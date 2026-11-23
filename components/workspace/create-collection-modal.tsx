"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Briefcase,
  Heart,
  Calendar,
  Users,
  Bookmark,
  MoreHorizontal,
  Plus,
  X,
  ArrowRight,
  ArrowLeft,
  Check,
  Sparkles,
  Loader2,
  Shield,
  Lock,
  Globe,
  Palette,
  MessageSquare,
  User,
  Radio,
  Wrench,
  Headphones,
  Upload,
  Image as ImageIcon,
  Copy,
  AlertCircle,
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { useAuthStore } from "@/lib/store/auth-store";
import { toast } from "sonner";
import { getFirstPropertyRoute } from "@/lib/utils/collection-nav";
import { collectionsApi } from "@/lib/api/collections";

export interface CategoryOption {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ElementType;
  iconColor: string;
  iconBg: string;
  defaultProperties: string[];
}

export const CATEGORIES: CategoryOption[] = [
  {
    id: "job_post",
    title: "Job Post",
    subtitle: "Save and manage job posts",
    icon: Briefcase,
    iconColor: "text-indigo-600",
    iconBg: "bg-indigo-100",
    defaultProperties: ["Job", "Profile", "Chat"],
  },
  {
    id: "dating",
    title: "Dating",
    subtitle: "Connect and explore profiles",
    icon: Heart,
    iconColor: "text-rose-500",
    iconBg: "bg-rose-100",
    defaultProperties: ["Profile", "Chat"],
  },
  {
    id: "events",
    title: "Events",
    subtitle: "Save your events and meetups",
    icon: Calendar,
    iconColor: "text-emerald-600",
    iconBg: "bg-emerald-100",
    defaultProperties: ["Chat", "Profile", "Nexo_Feeds"],
  },
  {
    id: "groups",
    title: "Groups",
    subtitle: "Manage your groups and communities",
    icon: Users,
    iconColor: "text-sky-600",
    iconBg: "bg-sky-100",
    defaultProperties: ["Chat", "Nexo_Feeds", "Profile"],
  },
  {
    id: "bookmarks",
    title: "Bookmarks",
    subtitle: "Save useful links and content",
    icon: Bookmark,
    iconColor: "text-amber-500",
    iconBg: "bg-amber-100",
    defaultProperties: ["Nexo_Feeds", "Profile"],
  },
  {
    id: "others",
    title: "Others",
    subtitle: "Any other collection",
    icon: MoreHorizontal,
    iconColor: "text-purple-600",
    iconBg: "bg-purple-100",
    defaultProperties: ["Chat", "Profile", "Nexo_Feeds"],
  },
];

const THEME_COLORS = [
  { label: "Indigo", value: "#4F46E5", bgClass: "bg-indigo-600" },
  { label: "Emerald", value: "#10B981", bgClass: "bg-emerald-600" },
  { label: "Sky", value: "#0284C7", bgClass: "bg-sky-600" },
  { label: "Purple", value: "#9333EA", bgClass: "bg-purple-600" },
  { label: "Rose", value: "#E11D48", bgClass: "bg-rose-600" },
  { label: "Amber", value: "#D97706", bgClass: "bg-amber-600" },
];

export interface ModuleOption {
  key: string;
  label: string;
  icon: React.ElementType;
  desc: string;
  required?: boolean;
  disabled?: boolean;
  comingSoon?: boolean;
}

export const DEFAULT_MODULES: ModuleOption[] = [
  { key: "Chat", label: "Team & DM Chat", icon: MessageSquare, desc: "Direct messages, voice and video calling" },
  { key: "Profile", label: "Member Profiles", icon: User, desc: "User bios, roles, and contacts", required: true },
  { key: "Nexo_Feeds", label: "Community Feeds", icon: Radio, desc: "Announcements, posts, and reactions" },
  { key: "Job", label: "Jobs & Applications", icon: Briefcase, desc: "Job listings and candidate CVs" },
  { key: "Gig_Home", label: "Services & Pros", icon: Wrench, desc: "Marketplace for gig services" },
  { key: "Guest", label: "Helpdesk & Support", icon: Headphones, desc: "Ticketing and support channels" },
  { key: "Appointments", label: "Calendar Bookings", icon: Calendar, desc: "Schedule appointments and meetups", disabled: true, comingSoon: true },
];

interface CreateCollectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCollectionModal({ open, onOpenChange }: CreateCollectionModalProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { createCollection, selectCollectionByName } = useWorkspaceStore();

  const [step, setStep] = React.useState<1 | 2 | 3>(1);
  const [selectedCategory, setSelectedCategory] = React.useState<string>("job_post");

  // Step 2 Form States
  const [collectionName, setCollectionName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [isSlugCustomized, setIsSlugCustomized] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [selectedModules, setSelectedModules] = React.useState<string[]>(["Job", "Profile", "Chat"]);
  const [themeColor, setThemeColor] = React.useState("#4F46E5");
  const [visibility, setVisibility] = React.useState<"public" | "private" | "request_to_join">("public");

  // Slug availability state
  const [isCheckingSlug, setIsCheckingSlug] = React.useState(false);
  const [slugStatus, setSlugStatus] = React.useState<{
    available: boolean | null;
    reason?: string;
  }>({ available: null });

  // Avatar and Banner files & previews
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null);
  const [bannerFile, setBannerFile] = React.useState<File | null>(null);
  const [bannerPreview, setBannerPreview] = React.useState<string | null>(null);

  // Step 3 (Success & Invite)
  const [createdInviteUrl, setCreatedInviteUrl] = React.useState<string | null>(null);
  const [createdCollectionSlug, setCreatedCollectionSlug] = React.useState<string | null>(null);
  const [createdCollectionProps, setCreatedCollectionProps] = React.useState<string[]>([]);
  const [copiedInvite, setCopiedInvite] = React.useState(false);

  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const avatarInputRef = React.useRef<HTMLInputElement>(null);
  const bannerInputRef = React.useRef<HTMLInputElement>(null);

  // Reset when dialog opens
  React.useEffect(() => {
    if (open) {
      setStep(1);
      setSelectedCategory("job_post");
      setCollectionName("");
      setSlug("");
      setIsSlugCustomized(false);
      setDescription("");
      setSelectedModules(["Job", "Profile", "Chat"]);
      setThemeColor("#4F46E5");
      setVisibility("public");
      setIsSubmitting(false);
      setSlugStatus({ available: null });
      setAvatarFile(null);
      setAvatarPreview(null);
      setBannerFile(null);
      setBannerPreview(null);
      setCreatedInviteUrl(null);
      setCreatedCollectionSlug(null);
      setCopiedInvite(false);
    }
  }, [open]);

  // Debounced slug check
  React.useEffect(() => {
    const cleanSlug = slug.trim().toLowerCase();
    if (!cleanSlug || cleanSlug.length < 3) {
      setSlugStatus({ available: null });
      return;
    }

    const timer = setTimeout(async () => {
      setIsCheckingSlug(true);
      try {
        const res = await collectionsApi.checkNameAvailability(cleanSlug);
        setSlugStatus({
          available: res.available,
          reason: res.reason,
        });
      } catch {
        // Ignore network errors on check
        setSlugStatus({ available: true });
      } finally {
        setIsCheckingSlug(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [slug]);

  // When a category is chosen, configure initial default modules
  const handleSelectCategory = (catId: string) => {
    setSelectedCategory(catId);
    const cat = CATEGORIES.find((c) => c.id === catId);
    if (cat) {
      setSelectedModules(Array.from(new Set([...cat.defaultProperties, "Profile"])));
    }
  };

  // Auto-generate slug when name changes, unless user manually edited slug
  const handleNameChange = (val: string) => {
    setCollectionName(val);
    if (!isSlugCustomized) {
      const generatedSlug = val
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");
      setSlug(generatedSlug);
    }
  };

  const handleSlugChange = (val: string) => {
    setIsSlugCustomized(true);
    setSlug(
      val
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "")
    );
  };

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

  const toggleModule = (moduleKey: string) => {
    if (moduleKey === "Profile") return; // Profile is mandatory
    const modConfig = DEFAULT_MODULES.find((m) => m.key === moduleKey);
    if (modConfig?.disabled) {
      toast.info("This module is currently in development and coming soon.");
      return;
    }
    if (selectedModules.includes(moduleKey)) {
      setSelectedModules(selectedModules.filter((m) => m !== moduleKey));
    } else {
      setSelectedModules([...selectedModules, moduleKey]);
    }
  };

  const handleNext = () => {
    setStep(2);
  };

  const handleBack = () => {
    setStep(1);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = collectionName.trim();
    const cleanSlug = (slug || cleanName)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]/g, "_")
      .replace(/^_+|_+$/g, "");

    if (!cleanName) {
      toast.error("Please enter a collection name");
      return;
    }

    if (!cleanSlug || cleanSlug.length < 3) {
      toast.error("URL Identifier must be at least 3 characters");
      return;
    }

    if (slugStatus.available === false) {
      toast.error(slugStatus.reason || "This identifier is not available");
      return;
    }

    if (!user?.id) {
      toast.error("You must be logged in to create a collection");
      return;
    }

    setIsSubmitting(true);
    try {
      const activeCat = CATEGORIES.find((c) => c.id === selectedCategory);
      const propsList = Array.from(new Set(["Profile", ...selectedModules]));

      const newCollection = await createCollection({
        collection_name: cleanSlug,
        display_name: cleanName,
        collection_type: activeCat?.title || "general",
        description: description.trim() || activeCat?.subtitle || "",
        properties: propsList,
        theme_color: themeColor,
        visibility,
        avatarFile: avatarFile || undefined,
        bannerFile: bannerFile || undefined,
        userId: user.id,
      });

      if (newCollection) {
        toast.success(`Collection "${cleanName}" created successfully!`);

        // Create an initial invite code so owner can share immediately
        let inviteUrl = "";
        try {
          const invRes = await collectionsApi.createInvite(newCollection.id, {
            role: "user",
            max_uses: 50,
            expires_in_hours: 168,
          });
          if (invRes?.invite_code) {
            inviteUrl = `${window.location.origin}/invite/${invRes.invite_code}`;
          }
        } catch {
          // Ignore invite error
        }

        setCreatedInviteUrl(inviteUrl);
        setCreatedCollectionSlug(newCollection.collectionName);
        setCreatedCollectionProps(propsList);
        setStep(3);
      } else {
        toast.error("Failed to create collection. Please try again.");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to create collection");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFinishAndNavigate = () => {
    if (createdCollectionSlug) {
      selectCollectionByName(createdCollectionSlug);
      const targetRoute = getFirstPropertyRoute({
        collectionName: createdCollectionSlug,
        properties: createdCollectionProps,
      });
      onOpenChange(false);
      router.push(targetRoute);
    } else {
      onOpenChange(false);
    }
  };

  const handleCopyInvite = () => {
    if (createdInviteUrl) {
      navigator.clipboard.writeText(createdInviteUrl);
      setCopiedInvite(true);
      toast.success("Invite link copied!");
      setTimeout(() => setCopiedInvite(false), 2000);
    }
  };

  const currentCategory = CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl p-0 overflow-hidden rounded-3xl border border-slate-200/80 shadow-2xl bg-white max-h-[92vh] flex flex-col">
        {/* Hidden file inputs */}
        <input
          ref={avatarInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleAvatarChange}
        />
        <input
          ref={bannerInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handleBannerChange}
        />

        {/* Modal Top Header */}
        <div className="relative bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white p-6 pb-7 shrink-0">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="h-10 w-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
                <Sparkles className="h-5 w-5 text-indigo-300" />
              </div>
              <div>
                <DialogTitle className="text-lg font-bold text-white tracking-tight">
                  {step === 1
                    ? "Select Collection Type"
                    : step === 2
                    ? "Configure Your Collection"
                    : "Collection Ready!"}
                </DialogTitle>
                <DialogDescription className="text-xs text-indigo-200/90 mt-0.5">
                  {step === 1
                    ? "Choose a workspace template to customize features and collaboration"
                    : step === 2
                    ? "Set branding, URL identifier, access privacy, and enabled modules"
                    : "Your workspace has been created and dynamic tables provisioned"}
                </DialogDescription>
              </div>
            </div>

            {/* Step Indicators */}
            <div className="flex items-center gap-1.5 bg-white/10 backdrop-blur-md px-3 py-1.5 rounded-full border border-white/10 text-xs font-semibold">
              <span className={step >= 1 ? "text-indigo-300" : "text-white/40"}>1</span>
              <span className="text-white/30">/</span>
              <span className={step >= 2 ? "text-indigo-300" : "text-white/40"}>2</span>
              <span className="text-white/30">/</span>
              <span className={step === 3 ? "text-indigo-300" : "text-white/40"}>3</span>
            </div>
          </div>
        </div>

        {/* Scrollable Content Body */}
        <div className="p-6 overflow-y-auto flex-1">
          {step === 1 ? (
            /* STEP 1: Category Selection Grid */
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3.5">
              {CATEGORIES.map((cat) => {
                const Icon = cat.icon;
                const isSelected = selectedCategory === cat.id;

                return (
                  <div
                    key={cat.id}
                    onClick={() => handleSelectCategory(cat.id)}
                    className={`relative p-5 rounded-2xl border transition-all cursor-pointer flex flex-col items-center text-center group select-none ${
                      isSelected
                        ? "border-2 border-indigo-600 bg-indigo-50/40 shadow-xs ring-2 ring-indigo-600/10"
                        : "border-slate-200 hover:border-slate-300 hover:bg-slate-50/70 bg-white"
                    }`}
                  >
                    {/* Selected Badge */}
                    {isSelected && (
                      <span className="absolute top-3 right-3 h-5 w-5 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold shadow-xs">
                        <Check className="h-3 w-3 stroke-[3]" />
                      </span>
                    )}

                    {/* Icon Container */}
                    <div
                      className={`h-12 w-12 rounded-xl flex items-center justify-center mb-3 transition-transform group-hover:scale-105 ${cat.iconBg} ${cat.iconColor}`}
                    >
                      <Icon className="h-6 w-6 stroke-[2]" />
                    </div>

                    {/* Title */}
                    <h4 className="font-bold text-sm text-slate-900">
                      {cat.title}
                    </h4>

                    {/* Subtitle */}
                    <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                      {cat.subtitle}
                    </p>
                  </div>
                );
              })}
            </div>
          ) : step === 2 ? (
            /* STEP 2: Collection Details & Customization */
            <form id="create-collection-form" onSubmit={handleSubmit} className="space-y-5">
              {/* Selected Category Chip */}
              <div className="flex items-center justify-between p-3 rounded-2xl bg-slate-50 border border-slate-200 text-xs">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-slate-500">Selected Category:</span>
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-indigo-100 text-indigo-700 font-bold">
                    {currentCategory?.title}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleBack}
                  className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span>Change Category</span>
                </button>
              </div>

              {/* Branding Image Pickers (Avatar & Banner) */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">Workspace Logo & Cover</label>
                <div className="flex items-center gap-3">
                  {/* Avatar Picker */}
                  <div
                    onClick={() => avatarInputRef.current?.click()}
                    className="h-16 w-16 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-500 flex flex-col items-center justify-center cursor-pointer overflow-hidden relative group bg-slate-50 transition-colors shrink-0"
                    title="Upload Logo"
                  >
                    {avatarPreview ? (
                      <img src={avatarPreview} alt="Logo" className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex flex-col items-center text-slate-400 group-hover:text-indigo-600">
                        <Upload className="h-5 w-5" />
                        <span className="text-[9px] font-semibold mt-0.5">Logo</span>
                      </div>
                    )}
                  </div>

                  {/* Banner Picker */}
                  <div
                    onClick={() => bannerInputRef.current?.click()}
                    className="flex-1 h-16 rounded-2xl border-2 border-dashed border-slate-300 hover:border-indigo-500 flex items-center justify-center cursor-pointer overflow-hidden relative group bg-slate-50 transition-colors px-3"
                    title="Upload Cover Banner"
                  >
                    {bannerPreview ? (
                      <img src={bannerPreview} alt="Banner" className="h-full w-full object-cover rounded-xl" />
                    ) : (
                      <div className="flex items-center gap-2 text-slate-400 group-hover:text-indigo-600">
                        <ImageIcon className="h-5 w-5" />
                        <span className="text-xs font-medium">Add header cover banner (optional)</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Collection Name & Identifier */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">
                    Collection Title <span className="text-rose-500">*</span>
                  </label>
                  <Input
                    required
                    placeholder="e.g., Tech Innovators"
                    value={collectionName}
                    onChange={(e) => handleNameChange(e.target.value)}
                    className="rounded-xl border-slate-200 text-sm focus-visible:ring-indigo-600"
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                    <span>URL Identifier / Slug</span>
                    {isCheckingSlug ? (
                      <span className="text-[10px] text-slate-400 flex items-center gap-1">
                        <Loader2 className="h-3 w-3 animate-spin" /> Checking...
                      </span>
                    ) : slugStatus.available === true ? (
                      <span className="text-[10px] text-emerald-600 font-semibold flex items-center gap-0.5">
                        <Check className="h-3 w-3" /> Available
                      </span>
                    ) : slugStatus.available === false ? (
                      <span className="text-[10px] text-rose-500 font-medium flex items-center gap-0.5">
                        <AlertCircle className="h-3 w-3" /> {slugStatus.reason || "Taken"}
                      </span>
                    ) : (
                      <span className="text-[10px] text-slate-400 font-normal">Alphanumeric</span>
                    )}
                  </label>
                  <Input
                    required
                    placeholder="e.g., tech_innovators"
                    value={slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    className={`rounded-xl border-slate-200 text-sm font-mono focus-visible:ring-indigo-600 ${
                      slugStatus.available === true
                        ? "border-emerald-300 bg-emerald-50/20"
                        : slugStatus.available === false
                        ? "border-rose-300 bg-rose-50/20"
                        : ""
                    }`}
                  />
                </div>
              </div>

              {/* Description */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  Description <span className="text-slate-400 font-normal text-[11px]">(Optional)</span>
                </label>
                <textarea
                  rows={2}
                  placeholder="Tell members about this collection and workspace..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 p-3 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600 resize-none font-sans"
                />
              </div>

              {/* Enabled Modules / Properties */}
              <div className="space-y-2">
                <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
                  <span>Enabled Modules & Features</span>
                  <span className="text-[11px] text-indigo-600 font-medium">Auto-Provisioned</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {DEFAULT_MODULES.map((mod) => {
                    const Icon = mod.icon;
                    const isChecked = selectedModules.includes(mod.key);
                    const isMandatory = mod.required;
                    const isDisabled = mod.disabled;

                    return (
                      <div
                        key={mod.key}
                        onClick={() => !isDisabled && toggleModule(mod.key)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors select-none ${
                          isDisabled
                            ? "border-slate-200 bg-slate-50/70 opacity-60 cursor-not-allowed text-slate-400"
                            : isChecked
                            ? "border-indigo-300 bg-indigo-50/30 text-indigo-900 cursor-pointer"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700 cursor-pointer"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div
                            className={`p-1.5 rounded-lg shrink-0 ${
                              isDisabled
                                ? "bg-slate-100 text-slate-400"
                                : isChecked
                                ? "bg-indigo-100 text-indigo-600"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <p className="text-xs font-bold truncate">{mod.label}</p>
                              {mod.comingSoon && (
                                <span className="text-[9px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-full bg-amber-100 text-amber-700 shrink-0">
                                  Coming Soon
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-400 truncate">{mod.desc}</p>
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
              </div>

              {/* Theme Color & Visibility */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
                {/* Theme Color */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Palette className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Branding Accent Color</span>
                  </label>
                  <div className="flex items-center gap-2 pt-1">
                    {THEME_COLORS.map((col) => (
                      <button
                        key={col.value}
                        type="button"
                        onClick={() => setThemeColor(col.value)}
                        className={`h-7 w-7 rounded-full ${col.bgClass} flex items-center justify-center transition-transform hover:scale-110 cursor-pointer ${
                          themeColor === col.value ? "ring-2 ring-offset-2 ring-slate-900" : ""
                        }`}
                      >
                        {themeColor === col.value && <Check className="h-3.5 w-3.5 text-white stroke-[3]" />}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Visibility */}
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                    <Shield className="h-3.5 w-3.5 text-indigo-600" />
                    <span>Workspace Privacy</span>
                  </label>
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    <button
                      type="button"
                      onClick={() => setVisibility("public")}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        visibility === "public"
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Globe className="h-3 w-3" />
                      <span>Public</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibility("private")}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        visibility === "private"
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Lock className="h-3 w-3" />
                      <span>Private</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setVisibility("request_to_join")}
                      className={`px-2 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer transition-colors ${
                        visibility === "request_to_join"
                          ? "border-indigo-600 bg-indigo-50 text-indigo-700"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      <Users className="h-3 w-3" />
                      <span>Approval</span>
                    </button>
                  </div>
                </div>
              </div>
            </form>
          ) : (
            /* STEP 3: Success & Invite Link Share */
            <div className="py-4 text-center space-y-6">
              <div className="h-16 w-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                <Check className="h-8 w-8 stroke-[3]" />
              </div>

              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Workspace Created Successfully!
                </h3>
                <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">
                  You are now the owner of this workspace. Dynamic database tables have been provisioned and ready for your team.
                </p>
              </div>

              {createdInviteUrl && (
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left space-y-2 max-w-md mx-auto">
                  <label className="text-xs font-bold text-slate-700">Shareable Invite Link</label>
                  <div className="flex items-center gap-2">
                    <Input
                      readOnly
                      value={createdInviteUrl}
                      className="h-10 rounded-xl border-slate-200 text-xs font-mono bg-white select-all"
                    />
                    <Button
                      type="button"
                      onClick={handleCopyInvite}
                      className="h-10 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5 shrink-0"
                    >
                      {copiedInvite ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                      <span>{copiedInvite ? "Copied" : "Copy"}</span>
                    </Button>
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Anyone with this link can join your workspace directly.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Modal Bottom Action Bar */}
        <div className="p-5 border-t border-slate-100 bg-slate-50/50 flex items-center justify-between shrink-0">
          {step === 1 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="rounded-xl border-slate-200 text-xs font-semibold px-4 cursor-pointer"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleNext}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-5 gap-1.5 shadow-sm cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </>
          ) : step === 2 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={isSubmitting}
                className="rounded-xl border-slate-200 text-xs font-semibold px-4 gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </Button>
              <Button
                type="submit"
                form="create-collection-form"
                disabled={isSubmitting || !collectionName.trim() || slugStatus.available === false}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-6 gap-2 shadow-sm cursor-pointer"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Provisioning Workspace...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Create Collection</span>
                  </>
                )}
              </Button>
            </>
          ) : (
            <div className="w-full flex justify-end">
              <Button
                type="button"
                onClick={handleFinishAndNavigate}
                className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-6 gap-2 shadow-sm cursor-pointer"
              >
                <span>Go to Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
