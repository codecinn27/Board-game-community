import { Dices } from "lucide-react";
import { type ReactNode } from "react";
import Image from "next/image";
import { coverTheme } from "@/lib/design/cover-tint";
import { coverInitial } from "@/lib/games/cover-initial";
import { coverUrl } from "@/lib/games/cover-url";
import { cn } from "@/lib/utils";

type CoverTileProps = {
  name: string;
  /** `#rrggbb` sampled from the cover; null uses the neutral tile. */
  tint: string | null;
  /** File name in the `covers` bucket; null keeps the tint tile. */
  path?: string | null;
  /** Sets the size and radius; the icon and letter scale with the tile. */
  className?: string;
  /**
   * How wide the tile shows, as the image `sizes` attribute (`"72px"`, or
   * `"(min-width: 768px) 20vw, 50vw"` for a grid). Required, because a guess
   * that is too big makes a phone download a 640px picture for a 64px tile.
   * For a tile whose width changes with a layout picker, give the widest.
   */
  sizes: string;
  /** For covers above the fold, so the largest one is not lazy loaded. */
  eager?: boolean;
  /** Drawn on top of the cover, such as a `RankBadge`. */
  children?: ReactNode;
};

/**
 * A game's cover: its image from the `covers` bucket when it has one, else the
 * stand in: calmed tint, dice icon, and the first character of the name (spec
 * 0006, AC-6). Decorative: the link around it carries the name.
 */
export function CoverTile({
  name,
  tint,
  path,
  className,
  sizes,
  eager = false,
  children,
}: CoverTileProps) {
  const url = coverUrl(path);
  const theme = tint === null ? null : coverTheme(tint);

  return (
    <div
      aria-hidden
      className={cn(
        "@container relative aspect-square overflow-hidden",
        theme === null && "bg-muted text-foreground",
        className,
      )}
      style={
        theme === null
          ? undefined
          : { backgroundColor: theme.tint, color: theme.ink }
      }
    >
      {url === null ? (
        <>
          <Dices className="absolute top-[10cqw] left-[10cqw] size-[20cqw] opacity-70" />
          <span className="absolute inset-0 flex items-center justify-center text-[length:46cqw] leading-none font-bold">
            {coverInitial(name)}
          </span>
        </>
      ) : (
        <Image
          src={url}
          alt=""
          fill
          loading={eager ? "eager" : "lazy"}
          sizes={sizes}
          // Served straight from Supabase, not through Vercel's resizer: the
          // Hobby plan caps resizes and then answers 402 for every cover. The
          // files are already at most 600px and 150 KB, with a 30 day cache.
          unoptimized
          className="object-cover object-top"
        />
      )}
      {children}
    </div>
  );
}
