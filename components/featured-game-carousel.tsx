"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { GameArtwork } from "@/components/game-artwork";
import { Icon } from "@/components/icon";
import { formatViews } from "@/lib/data";
import type { GameSummary as Game } from "@/lib/catalog";

export function FeaturedGameCarousel({ games }: { games: Game[] }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const activeGame = games[activeIndex];

  useEffect(() => {
    if (games.length < 2 || hovered || focused || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setTimeout(() => {
      if (!document.hidden) setActiveIndex((current) => (current + 1) % games.length);
    }, 6000);
    const resume = () => {
      if (!document.hidden) setActiveIndex((current) => (current + 1) % games.length);
    };
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [activeIndex, games.length, hovered, focused]);

  if (!activeGame) return null;

  const goToPrevious = () => setActiveIndex((current) => (current - 1 + games.length) % games.length);
  const goToNext = () => setActiveIndex((current) => (current + 1) % games.length);

  return (
    <div className="featured-carousel" aria-label="热门游戏推荐" onMouseEnter={() => setHovered(true)} onMouseLeave={() => setHovered(false)}
      onFocus={() => setFocused(true)} onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}>
      <div className="featured-carousel__toolbar">
        <span><Icon name="trending" size={18} />热门推荐</span>
        <div className="featured-carousel__controls">
          <button aria-label="上一款热门游戏" disabled={games.length < 2} onClick={goToPrevious} type="button">
            <Icon className="featured-carousel__previous" name="arrow-right" size={18} />
          </button>
          <strong>{activeIndex + 1}<small> / {games.length}</small></strong>
          <button aria-label="下一款热门游戏" disabled={games.length < 2} onClick={goToNext} type="button">
            <Icon name="arrow-right" size={18} />
          </button>
        </div>
      </div>

      <article className="featured-showcase" key={activeGame.slug}>
        <GameArtwork game={activeGame} variant="featured" />
        <div className="featured-showcase__shade" />
        <div className="featured-showcase__badges">
          <span>{activeGame.category}</span><span><Icon name="star" size={14} />{activeGame.score}</span>
        </div>
        <div className="featured-showcase__content">
          <small>{activeGame.englishTitle}</small>
          <h2>{activeGame.title}</h2>
          <p>{activeGame.tagline}</p>
          <div className="featured-showcase__meta">
            <span><Icon name="eye" size={16} />{formatViews(activeGame.views)}</span>
            <span><Icon name="hard-drive" size={16} />{activeGame.size}</span>
          </div>
          <Link className="featured-showcase__cta" href={`/games/${activeGame.slug}`} prefetch={false} target="_blank" rel="noopener noreferrer">查看游戏详情 <Icon name="arrow-right" size={18} /></Link>
        </div>
      </article>

      {games.length > 1 && (
        <div className="featured-carousel__dots" aria-label="选择热门游戏" role="group">
          {games.map((game, index) => (
            <button
              aria-label={`查看第 ${index + 1} 款：${game.title}`}
              aria-pressed={index === activeIndex}
              className={index === activeIndex ? "is-active" : ""}
              key={game.slug}
              onClick={() => setActiveIndex(index)}
              type="button"
            />
          ))}
        </div>
      )}
    </div>
  );
}
