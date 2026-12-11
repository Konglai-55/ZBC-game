import { gameDateLabel } from "@/lib/catalog";
import Link from "next/link";
import { formatViews, getPlatform } from "@/lib/data";
import type { GameSummary as Game } from "@/lib/catalog";
import { GameArtwork } from "@/components/game-artwork";
import { Icon } from "@/components/icon";

export function GameCard({ game, variant = "standard" }: { game: Game; variant?: "standard" | "platform" | "compact" }) {
  const platform = getPlatform(game.platform);
  const date = gameDateLabel(game.updated, game.publishedAt);
  const compactDate = /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(5) : date;
  const size = game.size?.trim();
  return (
    <Link className={`game-card game-card--${variant}`} href={`/games/${game.slug}`} prefetch={false} target="_blank" rel="noopener noreferrer">
      <div className="game-card__media">
        <GameArtwork game={game} />
        <div className="game-card__topline">
          {variant !== "compact" && <span className="tag tag--cool" title={game.category}>{game.category}</span>}
          <span className="tag game-card__score" title={`游戏评分 ${game.score}`}><Icon name="star" size={12} />{game.score}</span>
        </div>
      </div>
      <div className="game-card__body">
        <div className="game-card__platform">{platform?.shortLabel} · {variant === "compact" ? game.category : game.genre}</div>
        <h3>{game.title}</h3>
        {variant !== "compact" && <p>{game.englishTitle}</p>}
        <div className="game-card__meta">
          <span title={`游戏大小 ${size || "未标注"}`}>{size || "—"}</span>
          <span className="game-card__date" title={`上架时间 ${date}`}>
            <span>{date}</span><span>{compactDate}</span>
          </span>
          <span title={`阅读量 ${game.views}`}><Icon name="eye" size={14} />{formatViews(game.views)}</span>
        </div>
      </div>
    </Link>
  );
}

export function RankedGame({ game, rank, mode = "ranking" }: { game: Game; rank: number; mode?: "ranking" | "updated" }) {
  const platform = getPlatform(game.platform);
  return (
    <Link className="ranked-game" href={`/games/${game.slug}`} prefetch={false} target="_blank" rel="noopener noreferrer">
      <div className="ranked-game__art">
        <GameArtwork game={game} variant="compact" />
        <span>{mode === "updated" ? `更新 ${rank}` : `TOP ${rank}`}</span>
      </div>
      <div>
        <strong>{game.title}</strong>
        <div className="ranked-game__meta">
          <span className="ranked-game__category" title={`游戏平台：${platform?.label ?? "其他游戏"}`}>{game.platform === "switch" ? "Switch" : platform?.shortLabel ?? "其他"}</span>
          <small title={game.genre}>{mode === "updated" ? `${game.updatedLabel ?? gameDateLabel(game.updated, game.updatedAt)} 更新` : [game.category || game.genre, game.size].filter(Boolean).join(" · ")}</small>
        </div>
      </div>
    </Link>
  );
}
