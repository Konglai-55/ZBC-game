"use client";

import Link from "next/link";
import { useState } from "react";
import { GameCard, RankedGame } from "@/components/game-card";
import { Icon } from "@/components/icon";
import type { GameSummary as Game } from "@/lib/catalog";

type SortMode = "latest" | "hot";

export function HomeWeeklyPicks({ games, initialSort }: { games: Record<SortMode | "ranking", Game[]>; initialSort: SortMode }) {
  const [sort, setSort] = useState<SortMode>(initialSort);

  function selectSort(nextSort: SortMode) {
    setSort(nextSort);
    window.history.replaceState(null, "", `/?sort=${nextSort}#weekly-picks`);
  }

  return (
    <section className="section shell" id="weekly-picks">
      <div className="section-heading">
        <div>
          <span className="eyebrow"><Icon name="sparkles" size={18} />当前热门电脑游戏推荐</span>
          <h2>必玩电脑游戏</h2>
        </div>
        <div className="section-heading__actions">
          <nav className="sort-toggle" aria-label="内容排序">
            <button className={sort === "latest" ? "is-active" : ""} type="button" aria-pressed={sort === "latest"} onClick={() => selectSort("latest")}>最新</button>
            <button className={sort === "hot" ? "is-active" : ""} type="button" aria-pressed={sort === "hot"} onClick={() => selectSort("hot")}>热门</button>
          </nav>
          <Link prefetch={false} className="text-link" href="/category/pc">查看全部 <Icon name="arrow-right" size={17} /></Link>
        </div>
      </div>
      <div className="home-content-grid">
        <div className="game-grid">
          {games[sort].map((game) => <GameCard game={game} key={game.slug} />)}
        </div>
        <aside className="ranking-panel ranking-panel--sticky">
          <div className="ranking-panel__heading"><span><Icon name="trending" size={18} />全站热门</span><small>实时</small></div>
          <div className="ranking-list">{games.ranking.map((game, index) => <RankedGame game={game} rank={index + 1} key={game.slug} />)}</div>
        </aside>
      </div>
    </section>
  );
}
