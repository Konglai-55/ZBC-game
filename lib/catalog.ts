import type { Game, ResourceItem } from "./types";

const searchSeparators = /[\p{P}\s]+/gu;
const shanghaiDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Shanghai" });

export function searchGamesFrom(games: Game[], query: string): Game[] {
  const text = query.normalize("NFKC").trim().toLowerCase();
  if (!text) return games;

  const keyword = text.replace(searchSeparators, "");
  if (!keyword) return [];

  return games.filter((game) => {
    const fields = [game.title, game.englishTitle, game.category, game.genre, game.tagline];
    return fields.join(" ").normalize("NFKC").toLowerCase().includes(text)
      || fields.some((field) => field?.normalize("NFKC").toLowerCase().replace(searchSeparators, "").includes(keyword));
  });
}

export function isGameWithin10G(size: string) {
  const match = /^(\d+(?:\.\d+)?)\s*(B|[KMGT](?:I?B)?)$/i.exec(size.normalize("NFKC").trim());
  if (!match) return false;
  const amount = Number(match[1]);
  const unitPower = "BKMGT".indexOf(match[2][0].toUpperCase());
  return amount > 0 && amount <= 10 * 1024 ** (3 - unitPower);
}

export type GameSummary = Omit<Game, "downloads" | "description" | "requirements" | "resourceIds"> & { updatedLabel?: string };
export function summary({ downloads, description, requirements, resourceIds, ...card }: Game): GameSummary {
  return { ...card, updatedLabel: gameDateLabel(card.updated, card.updatedAt) };
}

export function gameDateLabel(date: string, timestamp?: string, now = new Date()) {
  const today = Date.parse(shanghaiDate.format(now));
  const day = timestamp && Number.isFinite(Date.parse(timestamp)) ? shanghaiDate.format(new Date(timestamp)) : date.slice(0, 10);
  const age = (today - Date.parse(day)) / 86_400_000;
  if (age === 0) return "今天";
  if (age >= 1 && age <= 7) return `${age} 天前`;
  return day || date;
}

export function byPublication(a: GameSummary, b: GameSummary) {
  return Date.parse(b.publishedAt || b.updated) - Date.parse(a.publishedAt || a.updated);
}

export function byClicks(a: GameSummary, b: GameSummary) {
  return b.views - a.views || b.score - a.score;
}

export function randomizedPopular<T extends GameSummary>(games: T[], seed: number, limit = games.length) {
  return [...games].sort(byClicks).slice(0, limit).map((game, rank) => {
    let hash = seed | 0;
    for (let i = 0; i < game.slug.length; i++) hash = Math.imul(hash ^ game.slug.charCodeAt(i), 16777619);
    return { game, position: rank + (hash >>> 0) / 2 ** 32 * 6 };
  }).sort((a,b) => a.position - b.position).map(({ game }) => game);
}

export function carouselSelection(games: Game[], clicks: Record<string, number>) {
  const pool = [...games].sort((a,b) => (clicks[b.slug] ?? 0) - (clicks[a.slug] ?? 0)).slice(0, 50);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool.slice(0, 7);
}

export function relativeDate(date: string, timestamp?: string, now = Date.now()) {
  if (timestamp) {
    const minutes = Math.floor((now - Date.parse(timestamp)) / 60000);
    if (minutes >= 0 && minutes < 60) return minutes ? `${minutes}分钟前` : "刚刚";
    if (minutes >= 60 && minutes < 1440) return `${Math.floor(minutes / 60)}小时前`;
  }
  const parts = /^(\d{4})-(\d{2})-(\d{2})/.exec(date);
  return parts ? `${Number(parts[2])}月${Number(parts[3])}日` : date;
}

export function updatePeriods(now = new Date()) {
  const today = shanghaiDate.format(now);
  const monday = new Date(today + "T00:00:00Z");
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() + 6) % 7);
  return { today, week: monday.toISOString().slice(0, 10), month: today.slice(0, 7) + "-01" };
}

export function recommendations(game: Game, games: Game[]) {
  const weight = (item: Game) => Number(Boolean(game.series && item.series === game.series)) * 4
    + Number(Boolean(game.genre && item.genre === game.genre)) * 2
    + Number(Boolean(game.category && item.category === game.category));
  return games.filter(item => item.slug !== game.slug && weight(item) > 0)
    .sort((a, b) => weight(b) - weight(a) || b.views - a.views).slice(0, 8);
}

export function discoveryPage(games: Game[], platform: string, sort: string, page: number, seed = 0) {
  const scoped = games.filter(game => game.platform === platform);
  const ordered = sort === "hot" ? randomizedPopular(scoped, seed) : scoped.sort(byPublication);
  const pageCount = Math.max(1,Math.ceil(scoped.length/10));
  const current = Math.max(1, Math.min(Number.isSafeInteger(page) ? page : 1, pageCount));
  return { items: ordered.slice((current-1)*10,current*10).map(summary), page: current, pageCount };
}

export function weeklySelection(games: Game[], seed: number) {
  const pc = games.filter(game => game.platform === "pc");
  const pinned = pc.filter(game => game.pinned).sort(byPublication);
  const pick = (items: Game[]) => [...pinned, ...items.filter(game => !game.pinned)].slice(0, 16).map(summary);
  return {
    hot: pick(randomizedPopular(pc.filter(game => !game.pinned), seed, 19)),
    latest: pick(pc.sort(byPublication)),
  };
}

export function rankGames(games: Game[], clicks?: Record<string, number>) {
  return [...games].sort((a,b) => {
    if (clicks) return (clicks[b.slug] ?? 0) - (clicks[a.slug] ?? 0) || byClicks(a,b);
    return byClicks(a,b);
  }).slice(0, 16).map(summary);
}

export function resourceListItem(resource: ResourceItem) {
  const { id, group, category, name, description, version, size, updated, published } = resource;
  const downloadLabel = resource.downloads?.some(source => source.enabled !== false && (source.qrCode || source.shareUrl)) ? "多网盘"
    : resource.fileUrl ? "本机附件" : resource.externalUrl ? "外部链接" : "未配置";
  return { id, group, category, name, description, version, size, updated, published, downloadLabel };
}

export type ResourceListItem = ReturnType<typeof resourceListItem>;
