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
} from "lucide-react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { useAuthStore } from "@/lib/store/auth-store";
import { toast } from "sonner";
import { getFirstPropertyRoute } from "@/lib/utils/collection-nav";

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
    defaultProperties: ["Appointments", "Chat", "Profile"],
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

const AVAILABLE_MODULES = [
  { key: "Chat", label: "Team & DM Chat", icon: MessageSquare, desc: "Direct messages, voice and video calling" },
  { key: "Profile", label: "Member Profiles", icon: User, desc: "User bios, roles, and contacts", required: true },
  { key: "Nexo_Feeds", label: "Community Feeds", icon: Radio, desc: "Announcements, posts, and reactions" },
  { key: "Job", label: "Jobs & Applications", icon: Briefcase, desc: "Job listings and candidate CVs" },
  { key: "Gig_Home", label: "Services & Pros", icon: Wrench, desc: "Marketplace for gig services" },
  { key: "Guest", label: "Helpdesk & Support", icon: Headphones, desc: "Ticketing and support channels" },
  { key: "Appointments", label: "Calendar Bookings", icon: Calendar, desc: "Schedule appointments and meetups" },
];

interface CreateCollectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function CreateCollectionModal({ open, onOpenChange }: CreateCollectionModalProps) {
  const router = useRouter();
  const { user } = useAuthStore();
  const { createCollection, selectCollectionByName } = useWorkspaceStore();

  const [step, setStep] = React.useState<1 | 2>(1);
  const [selectedCategory, setSelectedCategory] = React.useState<string>("job_post");

  // Step 2 Form States
  const [collectionName, setCollectionName] = React.useState("");
  const [slug, setSlug] = React.useState("");
  const [isSlugCustomized, setIsSlugCustomized] = React.useState(false);
  const [description, setDescription] = React.useState("");
  const [selectedModules, setSelectedModules] = React.useState<string[]>(["Job", "Profile", "Chat"]);
  const [themeColor, setThemeColor] = React.useState("#4F46E5");
  const [visibility, setVisibility] = React.useState<"public" | "private" | "request_to_join">("public");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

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
    }
  }, [open]);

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

  const toggleModule = (moduleKey: string) => {
    if (moduleKey === "Profile") return; // Profile is mandatory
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

    if (!cleanSlug) {
      toast.error("Please provide a valid URL identifier");
      return;
    }

    if (!user?.id) {
      toast.error("You must be logged in to create a collection");
      return;
    }

    setIsSubmitting(true);
    try {
      const activeCat = CATEGORIES.find((c) => c.id === selectedCategory);
      const newCollection = await createCollection({
        collection_name: cleanSlug,
        display_name: cleanName,
        collection_type: activeCat?.title || "general",
        description: description.trim() || activeCat?.subtitle || "",
        properties: Array.from(new Set(["Profile", ...selectedModules])),
        theme_color: themeColor,
        visibility,
        userId: user.id,
      });

      if (newCollection) {
        toast.success(`Collection "${cleanName}" created successfully!`);
        onOpenChange(false);
        selectCollectionByName(newCollection.collectionName);
        router.push(getFirstPropertyRoute(newCollection));
      } else {
        toast.error("Could not create collection. Please check name availability.");
      }
    } catch (err: any) {
      console.error("Create collection error:", err);
      toast.error(err?.message || "Failed to create collection");
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentCategory = CATEGORIES.find((c) => c.id === selectedCategory);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="w-[calc(100%-2rem)] sm:max-w-2xl bg-white border border-slate-200 p-0 rounded-3xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col font-sans">
        {/* Header */}
        <div className="px-6 pt-6 pb-4 border-b border-slate-100 flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-2xl bg-indigo-600 text-white flex items-center justify-center shadow-sm shrink-0">
              <Plus className="h-5 w-5 stroke-[2.5]" />
            </div>
            <div>
              <DialogTitle className="text-xl font-extrabold text-slate-900 tracking-tight">
                Create Collection
              </DialogTitle>
              <DialogDescription className="text-xs sm:text-sm font-medium text-slate-500 mt-0.5">
                {step === 1
                  ? "Choose a category for your collection"
                  : `Customizing ${currentCategory?.title || "collection"} workspace`}
              </DialogDescription>
            </div>
          </div>
          <button
            onClick={() => onOpenChange(false)}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 1 ? (
            /* STEP 1: Categories Grid */
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3.5">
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
          ) : (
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
                    <span className="text-[10px] text-slate-400 font-normal">Alphanumeric</span>
                  </label>
                  <Input
                    required
                    placeholder="e.g., tech_innovators"
                    value={slug}
                    onChange={(e) => handleSlugChange(e.target.value)}
                    className="rounded-xl border-slate-200 text-sm font-mono focus-visible:ring-indigo-600"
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
                  <span className="text-[11px] text-indigo-600 font-medium">Customizable</span>
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {AVAILABLE_MODULES.map((mod) => {
                    const Icon = mod.icon;
                    const isChecked = selectedModules.includes(mod.key);
                    const isMandatory = mod.required;

                    return (
                      <div
                        key={mod.key}
                        onClick={() => toggleModule(mod.key)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between transition-colors cursor-pointer select-none ${
                          isChecked
                            ? "border-indigo-300 bg-indigo-50/30 text-indigo-900"
                            : "border-slate-200 bg-white hover:bg-slate-50 text-slate-700"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <div className={`p-1.5 rounded-lg ${isChecked ? "bg-indigo-100 text-indigo-600" : "bg-slate-100 text-slate-500"}`}>
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-xs font-bold">{mod.label}</p>
                            <p className="text-[10px] text-slate-400">{mod.desc}</p>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isMandatory}
                          onChange={() => {}}
                          className="h-4 w-4 rounded text-indigo-600 border-slate-300 focus:ring-indigo-500"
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
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-6 py-4 bg-slate-50/80 border-t border-slate-100 flex items-center justify-end gap-3">
          {step === 1 ? (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
                className="rounded-xl px-5 h-10 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-800 font-semibold text-xs"
              >
                Cancel
              </Button>
              <Button
                type="button"
                onClick={handleNext}
                className="rounded-xl px-6 h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs gap-2 shadow-xs"
              >
                <span>Next</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Button>
            </>
          ) : (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={handleBack}
                disabled={isSubmitting}
                className="rounded-xl px-5 h-10 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-800 font-semibold text-xs gap-1.5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back</span>
              </Button>
              <Button
                form="create-collection-form"
                type="submit"
                disabled={isSubmitting}
                className="rounded-xl px-6 h-10 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs gap-2 shadow-xs"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Creating Workspace...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Create Collection</span>
                  </>
                )}
              </Button>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
