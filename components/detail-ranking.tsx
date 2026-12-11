"use client";

import { useState } from "react";
import { RankedGame } from "@/components/game-card";
import { Icon } from "@/components/icon";
import type { GameSummary as Game } from "@/lib/catalog";

type RankingMode = "week" | "month" | "history";

const tabs: Array<{ key: RankingMode; label: string }> = [
  { key: "week", label: "近7天" },
  { key: "month", label: "近30天" },
  { key: "history", label: "累积" },
];

export function DetailRanking({ games, sticky = false }: { games: Record<RankingMode, Game[]>; sticky?: boolean }) {
  const [mode, setMode] = useState<RankingMode>("week");
  const ranked = games[mode];

  return (
    <section className={`ranking-panel${sticky ? " ranking-panel--sticky" : ""}`} aria-label="全站热门">
      <div className="ranking-panel__heading"><span><Icon name="trending" size={18} />全站热门</span></div>
      <div className="ranking-panel__periods" role="group" aria-label="热门榜单周期">
        {tabs.map((tab) => <button key={tab.key} type="button" aria-pressed={mode === tab.key} onClick={() => setMode(tab.key)}>{tab.label}</button>)}
      </div>
      <div className="ranking-list">
        {ranked.map((game, index) => <RankedGame game={game} rank={index + 1} key={game.slug} />)}
      </div>
    </section>
  );
}
