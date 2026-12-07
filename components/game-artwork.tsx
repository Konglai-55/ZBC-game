import Image from "next/image";
import { Icon } from "@/components/icon";
import type { GameSummary as Game } from "@/lib/catalog";
import { mediaUrl } from "@/lib/media-url";

type GameArtworkProps = {
  game: Game;
  variant?: "card" | "hero" | "compact";
  className?: string;
};

export function GameArtwork({ game, variant = "card", className = "" }: GameArtworkProps) {
  return (
    <div className={`game-art game-art--${variant} ${className}`}>
      {game.cover ? <Image
        alt={`${game.title} 游戏宣传图`}
        fill
        loading={variant === "hero" ? "eager" : "lazy"}
        fetchPriority={variant === "hero" ? "high" : undefined}
        referrerPolicy="strict-origin"
        sizes={variant === "hero" ? "(max-width: 820px) 100vw, 58vw" : variant === "compact" ? "140px" : "(max-width: 620px) 50vw, 280px"}
        src={mediaUrl(game.cover)}
      /> : <span className="game-art__placeholder" aria-hidden="true"><Icon name="gamepad" size={28} /></span>}
    </div>
  );
}
