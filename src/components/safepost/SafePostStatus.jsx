import React, { useMemo, useState } from "react";
import { ShieldCheck, ShieldX, MessageCircleQuestion, Copy, Mail } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAuth } from "@/lib/AuthContext";
import { draftVendorQuestion, safePostVerdict } from "../../../api/_lib/safePost.js";

const LOOK = {
  safe: { label: "Safe", icon: ShieldCheck, className: "bg-emerald-500/10 text-emerald-600" },
  not_allowed: { label: "Not allowed", icon: ShieldX, className: "bg-red-500/10 text-red-600" },
  ask_vendor: { label: "Ask the vendor", icon: MessageCircleQuestion, className: "bg-amber-500/15 text-amber-700 dark:text-amber-400" },
};

/**
 * SafePost's answer for one product, with the "Ask the vendor" question ready
 * to copy or open in the owner's own email. The app never sends it.
 */
export default function SafePostStatus({ product }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const verdict = useMemo(() => safePostVerdict(product), [product]);
  const draft = useMemo(
    () => draftVendorQuestion(product, { senderName: user?.full_name || "" }),
    [product, user?.full_name]
  );
  const look = LOOK[verdict.status];
  const Icon = look.icon;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${draft.subject}\n\n${draft.body}`);
      toast.success("Question copied. Paste it into an email to the vendor's affiliate team.");
    } catch {
      toast.error("Couldn't copy. Select the text and copy it by hand.");
    }
  };
  const mailto = draft
    ? `mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`
    : null;

  return (
    <div className="mt-2">
      <div className="flex flex-wrap items-center gap-2">
        <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold ${look.className}`} title={verdict.reason}>
          <Icon className="h-3.5 w-3.5" />
          {look.label}
        </span>
        {draft && (
          <Button variant="outline" size="sm" className="h-7 px-2 text-xs" onClick={() => setOpen(true)}>
            Write the question
          </Button>
        )}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{verdict.reason}</p>
      {verdict.tiktok && <p className="mt-0.5 text-xs text-red-600">{verdict.tiktok}</p>}

      {draft && (
        <Dialog open={open} onOpenChange={setOpen}>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>Ask the vendor</DialogTitle>
              <DialogDescription>
                {verdict.reason} Here is a question, ready to send from your own email to the vendor's affiliate team. Nothing is sent until you send it.
              </DialogDescription>
            </DialogHeader>
            <div className="rounded-lg bg-muted p-3 text-sm">
              <p className="font-semibold">Subject: {draft.subject}</p>
              <pre className="mt-2 whitespace-pre-wrap font-sans">{draft.body}</pre>
            </div>
            <p className="text-xs text-muted-foreground">
              The affiliate team's email is usually on the vendor's affiliate page. When they answer, save their rules on this product.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={copy} className="gap-2">
                <Copy className="h-4 w-4" /> Copy the question
              </Button>
              <Button variant="outline" asChild className="gap-2">
                <a href={mailto}>
                  <Mail className="h-4 w-4" /> Open in my email
                </a>
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}
