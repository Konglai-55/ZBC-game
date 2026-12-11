"use client";

import Link from "next/link";
import { useState } from "react";
import { GameCard } from "@/components/game-card";
import { DetailRanking } from "@/components/detail-ranking";
import type { ComponentProps } from "react";
import { Icon } from "@/components/icon";
import type { GameSummary as Game } from "@/lib/catalog";

type SortMode = "latest" | "hot";

export function HomeWeeklyPicks({ games, initialSort, rankings }: { games: Record<SortMode, Game[]>; initialSort: SortMode; rankings: ComponentProps<typeof DetailRanking>["games"] }) {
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
        <DetailRanking games={rankings} sticky />
      </div>
    </section>
  );
}
