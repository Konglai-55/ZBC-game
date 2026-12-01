import { gameDateLabel } from "@/lib/catalog";
import Link from "next/link";
import { formatViews, getPlatform } from "@/lib/data";
import type { GameSummary as Game } from "@/lib/catalog";
import { GameArtwork } from "@/components/game-artwork";
import { Icon } from "@/components/icon";

export function GameCard({ game, variant = "standard" }: { game: Game; variant?: "standard" | "platform" | "compact" }) {
  const platform = getPlatform(game.platform);
  const platformCard = variant !== "standard";
  const date = platformCard ? (game.updatedLabel ?? gameDateLabel(game.updated, game.updatedAt)) : gameDateLabel(game.updated, game.publishedAt);
  return (
    <Link className={`game-card game-card--${variant}`} href={`/games/${game.slug}`} prefetch={false} target="_blank" rel="noopener noreferrer">
      <div className="game-card__media">
        <GameArtwork game={game} />
        <div className="game-card__topline">
          <span className="tag tag--cool" title={game.category}>{game.category}</span>
          <span className="tag game-card__score" title={`游戏评分 ${game.score}`}><Icon name="star" size={12} />{game.score}</span>
        </div>
      </div>
      <div className="game-card__body">
        {variant !== "compact" && <div className="game-card__platform">{platform?.shortLabel} · {game.genre}</div>}
        <h3>{game.title}</h3>
        {variant !== "compact" && <p>{game.englishTitle}</p>}
        <div className="game-card__meta">
          <span><Icon name="hard-drive" size={14} />{game.size}</span>
          {platformCard ? <span title={game.category}><span className="game-card__meta-text">{game.category}</span></span>
            : <span title={`点击量 ${game.views}`}><Icon name="eye" size={14} />{formatViews(game.views)}</span>}
          <span title={platformCard ? "更新时间" : "上架时间"}><Icon name="calendar" size={14} />{date}</span>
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
          <small title={game.genre}>{mode === "updated" ? `${game.updatedLabel ?? gameDateLabel(game.updated, game.updatedAt)} 更新` : `${game.category || game.genre} · ${formatViews(game.views)} 阅读`}</small>
        </div>
      </div>
    </Link>
  );
}
