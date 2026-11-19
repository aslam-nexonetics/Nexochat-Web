"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useWorkspaceStore } from "@/lib/store/workspace-store";
import { getFirstPropertyRoute } from "@/lib/utils/collection-nav";
import { toast } from "sonner";
import { Link2, Loader2, ArrowRight, ShieldCheck, Sparkles } from "lucide-react";

interface JoinCollectionModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function JoinCollectionModal({ open, onOpenChange }: JoinCollectionModalProps) {
  const router = useRouter();
  const { joinByInvite, selectCollectionByName } = useWorkspaceStore();
  const [inviteInput, setInviteInput] = React.useState("");
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setInviteInput("");
      setIsSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawCode = inviteInput.trim();
    if (!rawCode) {
      toast.error("Please enter an invite code or link");
      return;
    }

    // Extract code if user pasted a full URL
    const code = rawCode.includes("/invite/")
      ? rawCode.split("/invite/").pop()?.trim() || rawCode
      : rawCode;

    setIsSubmitting(true);
    try {
      const result = await joinByInvite(code);
      if (result.success && result.collection) {
        toast.success(result.message || `Joined ${result.collection.displayName || result.collection.collectionName}!`);
        onOpenChange(false);
        selectCollectionByName(result.collection.collectionName);
        const route = getFirstPropertyRoute({
          collectionName: result.collection.collectionName,
          properties: result.collection.properties,
        });
        router.push(route);
      } else if (result.success) {
        toast.success(result.message || "Successfully joined collection!");
        onOpenChange(false);
      } else {
        toast.error(result.message || "Invalid or expired invite code");
      }
    } catch (err: any) {
      toast.error(err.message || "Failed to join using invite code");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-3xl border border-slate-200/80 shadow-2xl bg-white">
        {/* Header Banner */}
        <div className="relative bg-gradient-to-br from-indigo-900 via-indigo-800 to-slate-900 text-white p-6 pb-7">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
              <Link2 className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-white tracking-tight">
                Join with Invite Code
              </DialogTitle>
              <DialogDescription className="text-xs text-indigo-200/90 mt-0.5">
                Enter your invitation code or link to access a private workspace
              </DialogDescription>
            </div>
          </div>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700 flex items-center justify-between">
              <span>Invite Code or Link</span>
              <span className="text-[11px] text-slate-400 font-normal">e.g. inv_8f29ac10</span>
            </label>
            <div className="relative">
              <Input
                required
                autoFocus
                placeholder="Paste invite code or link..."
                value={inviteInput}
                onChange={(e) => setInviteInput(e.target.value)}
                className="h-11 rounded-xl border-slate-200 text-sm font-mono pl-3.5 pr-10 focus-visible:ring-indigo-600"
              />
              <div className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400">
                <ShieldCheck className="h-4 w-4" />
              </div>
            </div>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              If a workspace admin shared an invite link or code with you, enter it here to instantly join and view channels.
            </p>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
              className="rounded-xl border-slate-200 text-xs font-semibold px-4 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              disabled={isSubmitting || !inviteInput.trim()}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold px-5 gap-1.5 shadow-sm cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Joining...</span>
                </>
              ) : (
                <>
                  <span>Join Workspace</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
