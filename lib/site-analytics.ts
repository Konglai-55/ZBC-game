import "server-only";

import { readFile } from "node:fs/promises";
import { rankGames } from "@/lib/catalog";
import type { Game } from "@/lib/types";

export type TrafficDay = {
  requests: number;
  bytes: number;
  pageViews: number;
  viewReports: number;
  botRequests: number;
  clientErrors: number;
  serverErrors: number;
  requestSeconds: number;
  hours: number[];
  hourlyBytes?: number[];
  hourlyRequests?: number[];
  hourlyViewReports?: number[];
  mediaRedirects?: number;
  pages: Record<string, number>;
  sources: Record<string, number>;
  devices: Record<string, number>;
  statuses: Record<string, number>;
};

type Snapshot = {
  version: 1;
  updatedAt: string;
  days: Record<string, TrafficDay>;
};

let cached: { until: number; snapshot: Promise<Snapshot | null> } | undefined;

export function readSiteAnalytics() {
  if (cached && cached.until > Date.now()) return cached.snapshot;
  const snapshot = loadSnapshot();
  cached = { until: Date.now() + 20_000, snapshot };
  return snapshot;
}

async function loadSnapshot(): Promise<Snapshot | null> {
  const path = process.env.ZBC_ANALYTICS_FILE || "/var/lib/zbc-analytics/snapshot.json";
  try {
    const data = JSON.parse(await readFile(path, "utf8")) as Snapshot;
    if (data.version !== 1 || !Number.isFinite(Date.parse(data.updatedAt)) || !data.days) {
      throw new Error("Invalid site analytics snapshot");
    }
    return data;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") console.error("ZBC analytics read failed", error);
    return null;
  }
}

const date = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

export function trafficDates(days: number, today = new Date()) {
  return Array.from({ length: days }, (_, index) =>
    date.format(new Date(today.getTime() - (days - index - 1) * 86_400_000)),
  );
}

export function gamePageClicks(snapshot: Snapshot | null, dates: string[]) {
  const counts: Record<string, number> = Object.create(null);
  for (const day of dates) {
    for (const [page, count] of Object.entries(snapshot?.days[day]?.pages ?? {})) {
      const slug = /^\/games\/([a-z0-9-]+)$/i.exec(page)?.[1];
      if (slug) counts[slug] = (counts[slug] ?? 0) + count;
    }
  }
  return counts;
}

export function gameRankings(games: Game[], snapshot: Snapshot | null, now = new Date()) {
  const days = trafficDates(30, now);
  return {
    week: rankGames(games, gamePageClicks(snapshot, days.slice(-7))),
    month: rankGames(games, gamePageClicks(snapshot, days)),
    history: rankGames(games),
  };
}
