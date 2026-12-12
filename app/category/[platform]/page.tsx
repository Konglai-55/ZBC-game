import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GameCard } from "@/components/game-card";
import { GAME_PAGE_SIZE, GamePagination } from "@/components/game-pagination";
import { Icon } from "@/components/icon";
import { PageHero } from "@/components/page-hero";
import { SortToggle } from "@/components/sort-toggle";
import { byPublication, isGameWithin10G } from "@/lib/catalog";
import { getPlatform, platformMeta } from "@/lib/data";
import { getSiteSettings, listGames } from "@/lib/content-store";

type PageProps = { params: Promise<{ platform: string }>; searchParams: Promise<{ filter?: string; sort?: string; page?: string }> };

const legacyPcFilters: Record<string, string> = {
  "最近更新": "最新游戏",
  "模拟器整合": "Switch模拟",
  "联机整合": "10G以内",
};

export async function generateStaticParams() {
  return platformMeta.map((item) => ({ platform: item.key }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { platform } = await params;
  const meta = getPlatform(platform);
  if (!meta) return { title: "游戏分类" };
  const settings = await getSiteSettings();
  const description = platform in settings.categoryIntroductions
    ? settings.categoryIntroductions[platform as keyof typeof settings.categoryIntroductions]
    : meta.description;
  return { title: meta.label, description };
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
  const { platform } = await params;
  const meta = getPlatform(platform);
  if (!meta) notFound();
  const settings = await getSiteSettings();
  const categoryIntroduction = platform in settings.categoryIntroductions
    ? settings.categoryIntroductions[platform as keyof typeof settings.categoryIntroductions]
    : `${meta.shortLabel} ${meta.description}`;
  const defaultFilter = platform === "pc" ? "最新游戏" : platform === "switch" ? "switch游戏" : platform === "ps5" ? "PS5游戏" : "全部";
  const { filter: requestedFilter = defaultFilter, sort: requestedSort, page: requestedPage } = await searchParams;
  const filter = meta.filters.length === 0 ? "全部" : platform === "pc" && Object.hasOwn(legacyPcFilters, requestedFilter) ? legacyPcFilters[requestedFilter] : requestedFilter;
  const supportsUpdateSort = platform === "pc" || platform === "switch";
  const sort = supportsUpdateSort && requestedSort === "update" ? "update" : requestedSort === "latest" ? "latest" : "hot";
  const allGames = (await listGames()).filter((game) => game.platform === platform);
  const isOverviewFilter = filter === "全部" || (platform === "pc" && filter === "最新游戏") || (platform === "switch" && filter === "switch游戏") || (platform === "ps5" && filter === "PS5游戏");
  const filtered = allGames.filter((game) => {
    if (isOverviewFilter) return true;
    if (filter === "双人游戏") return /双人|雙人|两人|雙打/i.test(game.category + " " + game.genre);
    if (filter === "音乐游戏") return /音乐|音樂|音游|节奏|節奏|rhythm/i.test(game.category + " " + game.genre);
    if (platform === "pc" && filter === "乙女系列") {
      return game.otome || [game.category, game.genre, game.series].some(value => value?.includes("乙女"));
    }
    if (platform === "pc" && filter === "10G以内") return isGameWithin10G(game.size);
    if (platform === "pc" && filter === "Switch模拟") {
      return [game.category, game.genre, game.badge].some((label) => /switch\s*模拟|模拟器整合/i.test(label));
    }
    return game.category.includes(filter) || game.genre.includes(filter) || game.badge.includes(filter.replace("近期", "")) || ((filter === "高分推荐" || filter === "经典必玩" || filter === "推荐") && game.score >= 8.8);
  });
  filtered.sort((a, b) => sort === "hot" ? b.views - a.views || b.score - a.score : sort === "update" ? b.updated.localeCompare(a.updated) : byPublication(a,b));
  const pageCount = Math.max(1, Math.ceil(filtered.length / GAME_PAGE_SIZE));
  const parsedPage = Number.parseInt(requestedPage ?? "1", 10);
  const currentPage = Math.min(Number.isFinite(parsedPage) && parsedPage > 0 ? parsedPage : 1, pageCount);
  const pageGames = filtered.slice((currentPage - 1) * GAME_PAGE_SIZE, currentPage * GAME_PAGE_SIZE);
  const categoryHref = (nextPage = 1, nextSort = sort, nextFilter = filter) => {
    const query = new URLSearchParams();
    if (meta.filters.length > 0) query.set("filter", nextFilter);
    if (nextSort !== "hot") query.set("sort", nextSort);
    if (nextPage > 1) query.set("page", String(nextPage));
    const queryString = query.toString();
    return `/category/${platform}${queryString ? `?${queryString}` : ""}`;
  };

  return (
    <>
      <PageHero eyebrow={categoryIntroduction} title={meta.label} description="" icon={platform === "mobile" ? "smartphone" : platform === "pc" ? "monitor" : "gamepad"} />
      <div className="shell section category-layout">
        <div>
          {meta.filters.length > 0 && <div className="filter-row" aria-label={`${meta.label}分类筛选`}>
            {meta.filters.map((item) => <Link prefetch={false} aria-current={filter === item ? "page" : undefined} className={filter === item ? "is-active" : ""} href={categoryHref(1, sort, item)} key={item}>{item}</Link>)}
          </div>}
          <form className="category-search category-search--prominent" action="/search">
            <Icon name="search" size={19} />
            <input aria-label={`搜索${meta.label}`} name="q" placeholder={`输入关键词，搜索${meta.label}…`} />
            <input type="hidden" name="platform" value={platform} />
            <button type="submit">搜索</button>
          </form>
          <div className="list-heading">
            <div><h2>{isOverviewFilter ? (sort === "hot" ? "热门游戏" : sort === "update" ? "最近更新" : "最新游戏") : filter}</h2></div>
            <div className="list-heading__actions">
              <SortToggle active={sort} hotHref={categoryHref(1, "hot")} latestHref={categoryHref(1, "latest")} updateHref={supportsUpdateSort ? categoryHref(1, "update") : undefined} />
            </div>
          </div>
          {filtered.length > 0 ? <><div className={`game-grid game-grid--category${pageGames.length < 4 ? " game-grid--sparse" : ""}`}>{pageGames.map((game) => <GameCard game={game} key={game.slug} />)}</div><GamePagination currentPage={currentPage} pageCount={pageCount} hrefForPage={(page) => categoryHref(page)} /></> : <div className="empty-state"><Icon name="search" size={28} /><h3>暂时没有匹配内容</h3><p>换一个筛选条件试试。</p></div>}
        </div>
      </div>
    </>
  );
}
