import Image from "next/image";
import { Icon } from "@/components/icon";
import { ResponsiveCover } from "@/components/responsive-cover";
import type { GameSummary as Game } from "@/lib/catalog";
import { isThumbnailSource, mediaUrl } from "@/lib/media-url";

type GameArtworkProps = {
  game: Game;
  variant?: "card" | "hero" | "compact" | "featured";
  className?: string;
};

export function GameArtwork({ game, variant = "card", className = "" }: GameArtworkProps) {
  const src = game.cover ? mediaUrl(game.cover) : "";
  const alt = `${game.title} 游戏宣传图`;
  const eager = variant === "hero" || variant === "featured";
  const thumbnail = variant !== "hero" && src.startsWith("/media/") && isThumbnailSource(src.slice(7));
  return (
    <div className={`game-art game-art--${variant} ${className}`}>
      {thumbnail ? <ResponsiveCover src={src} alt={alt} compact={variant === "compact"} featured={variant === "featured"} /> : src ? <Image
        alt={alt}
        fill
        loading={eager ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : undefined}
        referrerPolicy="strict-origin"
        src={src}
      /> : <span className="game-art__placeholder" aria-hidden="true"><Icon name="gamepad" size={28} /></span>}
    </div>
  );
}
