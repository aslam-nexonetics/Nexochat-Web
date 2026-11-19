"use client";

import * as React from "react";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { collectionsApi, CollectionInviteResponse } from "@/lib/api/collections";
import { toast } from "sonner";
import { Link2, Copy, Check, Loader2, Sparkles, Clock, Users, Shield } from "lucide-react";

interface CollectionInviteDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  collectionId: number | string;
  collectionName: string;
  displayName?: string;
}

export function CollectionInviteDialog({
  open,
  onOpenChange,
  collectionId,
  collectionName,
  displayName,
}: CollectionInviteDialogProps) {
  const [role, setRole] = React.useState("user");
  const [maxUses, setMaxUses] = React.useState<number | "">("");
  const [expiresInHours, setExpiresInHours] = React.useState<number | "">(72);
  const [isGenerating, setIsGenerating] = React.useState(false);
  const [latestInvite, setLatestInvite] = React.useState<CollectionInviteResponse | null>(null);
  const [copied, setCopied] = React.useState(false);

  React.useEffect(() => {
    if (open) {
      setCopied(false);
      // Auto-generate or fetch an invite link
      handleGenerate();
    }
  }, [open, collectionId]);

  const handleGenerate = async () => {
    if (!collectionId) return;
    setIsGenerating(true);
    try {
      const invite = await collectionsApi.createInvite(collectionId, {
        role,
        max_uses: maxUses === "" ? null : Number(maxUses),
        expires_in_hours: expiresInHours === "" ? null : Number(expiresInHours),
      });
      setLatestInvite(invite);
    } catch (err: any) {
      toast.error(err.message || "Failed to generate invite link");
    } finally {
      setIsGenerating(false);
    }
  };

  const inviteUrl = latestInvite?.invite_code
    ? typeof window !== "undefined"
      ? `${window.location.origin}/invite/${latestInvite.invite_code}`
      : latestInvite.invite_code
    : "";

  const handleCopy = () => {
    if (!inviteUrl) return;
    navigator.clipboard.writeText(inviteUrl);
    setCopied(true);
    toast.success("Invite link copied to clipboard!");
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md p-0 overflow-hidden rounded-3xl border border-slate-200 shadow-2xl bg-white">
        <div className="bg-gradient-to-br from-indigo-950 via-indigo-900 to-slate-900 text-white p-6 pb-7">
          <div className="flex items-center gap-3">
            <div className="h-11 w-11 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center border border-white/10 shadow-inner">
              <Link2 className="h-5 w-5 text-indigo-300" />
            </div>
            <div>
              <DialogTitle className="text-lg font-bold text-white tracking-tight">
                Invite Members
              </DialogTitle>
              <DialogDescription className="text-xs text-indigo-200/90 mt-0.5">
                Share access to {displayName || collectionName}
              </DialogDescription>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Generated Link Box */}
          <div className="space-y-2">
            <label className="text-xs font-bold text-slate-700">Invite Link</label>
            <div className="flex items-center gap-2">
              <Input
                readOnly
                value={isGenerating ? "Generating link..." : inviteUrl || "No active link"}
                className="h-11 rounded-xl border-slate-200 text-xs font-mono bg-slate-50 text-slate-700 select-all"
              />
              <Button
                type="button"
                onClick={handleCopy}
                disabled={!inviteUrl || isGenerating}
                className="h-11 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold gap-1.5 cursor-pointer shadow-xs shrink-0"
              >
                {copied ? <Check className="h-4 w-4 stroke-[3]" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </Button>
            </div>
            {latestInvite?.expires_at && (
              <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                <Clock className="h-3 w-3 text-slate-400" />
                <span>Expires: {new Date(latestInvite.expires_at).toLocaleDateString()}</span>
              </p>
            )}
          </div>

          {/* Quick Options */}
          <div className="border-t border-slate-100 pt-4 space-y-4">
            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <label className="font-semibold text-slate-600 block mb-1">Assigned Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200 px-2.5 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="user">Member (Default)</option>
                  <option value="viewer">Viewer (Read-only)</option>
                  <option value="admin">Admin</option>
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-600 block mb-1">Expiration</label>
                <select
                  value={String(expiresInHours)}
                  onChange={(e) => setExpiresInHours(e.target.value === "" ? "" : Number(e.target.value))}
                  className="w-full h-9 rounded-xl border border-slate-200 px-2.5 text-xs bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-600"
                >
                  <option value="24">24 hours</option>
                  <option value="72">3 days (Default)</option>
                  <option value="168">7 days</option>
                  <option value="">Never</option>
                </select>
              </div>
            </div>

            <Button
              type="button"
              variant="outline"
              onClick={handleGenerate}
              disabled={isGenerating}
              className="w-full rounded-xl border-slate-200 text-xs font-semibold h-9 cursor-pointer hover:bg-slate-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" />
                  <span>Updating Link...</span>
                </>
              ) : (
                <span>Generate New Link with Options</span>
              )}
            </Button>
          </div>

          <div className="flex justify-end pt-2">
            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenChange(false)}
              className="rounded-xl text-xs font-semibold px-4 cursor-pointer"
            >
              Done
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
