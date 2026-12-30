import { Copy, MessageCircle, Share2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Section } from "@/lib/nav";

/** Sends a short text and a link to one page. Nothing that the user typed is in the link. */
export const ShareButtons = ({ text, page }: { text: string; page: Section }) => {
  const url = `${window.location.origin}/#${page}`;
  const canShare = typeof navigator.share === "function";
  const isLocal = /^(localhost|127\.|192\.168\.)/.test(window.location.hostname);

  const share = async () => {
    try {
      if (canShare) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        toast("Copied. You can paste it anywhere.");
      }
    } catch (err) {
      if (!(err instanceof Error && err.name === "AbortError")) toast("Your browser did not allow this. Please copy the address of this page.");
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap gap-2">
        <Button asChild className="h-11">
          <a href={`https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}`} target="_blank" rel="noopener noreferrer"><MessageCircle className="mr-2 h-4 w-4" />Share on WhatsApp</a>
        </Button>
        <Button variant="outline" className="h-11" onClick={share}>{canShare ? <Share2 className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}{canShare ? "Share" : "Copy"}</Button>
      </div>
      {isLocal && <p className="text-xs text-accent">The app runs only on your computer now, so this link does not work for other people yet.</p>}
    </div>
  );
};
