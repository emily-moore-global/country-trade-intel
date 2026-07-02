import { cn } from "@/lib/utils/cn";

/**
 * Moore brand lockup: the diagonal-split square mark + "MOORE" wordmark.
 *
 * The mark is the official geometry — a square divided by its two diagonals into four
 * wedges: left & right in Moore cyan (var --moore-primary), bottom black, top white. It's
 * an inline SVG (scalable, no binary asset). To use the exact supplied artwork instead,
 * drop the official PNG/SVG into public/ and swap this for an <Image>.
 */
export function MooreLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 100 100" className="h-6 w-6 shrink-0" role="img" aria-label="Moore">
        <polygon points="0,0 100,0 50,50" fill="#ffffff" />
        <polygon points="0,0 0,100 50,50" fill="var(--moore-primary)" />
        <polygon points="100,0 100,100 50,50" fill="var(--moore-primary)" />
        <polygon points="0,100 100,100 50,50" fill="#000000" />
      </svg>
      <span className="text-base font-bold tracking-tight text-slate-900">MOORE</span>
    </span>
  );
}
