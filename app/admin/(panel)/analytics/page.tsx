import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { requireAdminPage } from "@/lib/admin-auth";
import { listGames } from "@/lib/content-store";
import { readSiteAnalytics, trafficDates, type TrafficDay } from "@/lib/site-analytics";
import { readSiteActivity } from "@/lib/site-activity-store";
import { ContentPerformance } from "./content-performance";
import { TrafficChart } from "./traffic-chart";
import styles from "./analytics.module.css";

export const metadata: Metadata = { title: "站长统计" };

const number = new Intl.NumberFormat("zh-CN");
const ranges = [
  { key: "today", label: "今天", days: 1 },
  { key: "yesterday", label: "昨天", days: 1 },
  { key: "7", label: "近 7 天", days: 7 },
  { key: "14", label: "近 14 天", days: 14 },
] as const;
const rankings = [
  { key: "pages", label: "热门页面" },
  { key: "games", label: "热门游戏" },
  { key: "sources", label: "访问来源" },
] as const;
const headings = ["日期", "页面浏览", "源站请求", "每次浏览回源", "阅读上报", "源站传输量", "媒体跳转", "4xx", "5xx", "平均耗时"];
const originRequestsTarget = 25;

function requestsPerView(requests: number, pageViews: number) {
  return pageViews > 0 ? `${(requests / pageViews).toFixed(1)} 次` : "—";
}
const sourceLabels: Record<string, string> = {
  "(none)": "无来源记录", "(internal)": "站内跳转", "(unknown)": "无法识别", "(other)": "其他",
};
const pathLabels: Record<string, string> = {
  "/": "首页", "/search": "站内搜索", "/category/pc": "电脑游戏", "/category/switch": "Switch 游戏",
  "/category/mobile": "手机游戏", "/category/ps5": "PS5 游戏", "/category/ps4": "PS4 游戏",
  "/category/other": "其他游戏", "/resources": "资源列表", "/help": "帮助中心",
};

function transfer(value: number) {
  if (value >= 1e9) return `${(value / 1e9).toFixed(2)} GB`;
  if (value >= 1e6) return `${(value / 1e6).toFixed(1)} MB`;
  return `${Math.round(value / 1e3)} KB`;
}

function rank(rows: TrafficDay[], key: "pages" | "sources" | "statuses" | "devices") {
  const totals = new Map<string, number>();
  for (const row of rows) {
    for (const [label, count] of Object.entries(row[key])) {
      totals.set(label, (totals.get(label) ?? 0) + count);
    }
  }
  return [...totals.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

function Ranking({ selected, period, rows, label, total }: {
  selected: (typeof rankings)[number]["key"];
  period: (typeof ranges)[number]["key"];
  rows: [string, number][];
  label: (key: string) => string;
  total: number;
}) {
  return (
    <section className={styles.detail} aria-labelledby="traffic-ranking">
      <header><h2 id="traffic-ranking">流量排行</h2><small>按页面浏览量</small></header>
      <nav className={styles.rankTabs} aria-label="流量排行类型">{rankings.map(({ key, label: text }) => (
        <Link key={key} href={`/admin/analytics?range=${period}&ranking=${key}`} scroll={false} aria-current={key === selected ? "page" : undefined}>{text}</Link>
      ))}</nav>
      <div className={styles.rankHeader}><span>{rankings.find(({ key }) => key === selected)?.label}</span><span>次数</span><span>占比</span></div>
      {rows.length ? <ol className={styles.ranking}>
        {rows.map(([key, count], index) => {
          const percent = total ? 100 * count / total : 0;
          const name = label(key);
          return <li key={key}>
            <div><span className={styles.rankIndex} aria-hidden="true">{index + 1}</span><span className={styles.rankLabel} title={key}>{name}</span></div>
            <strong>{number.format(count)}</strong><small>{percent.toFixed(1)}%</small>
            <span className={styles.rankTrack} aria-hidden="true"><span style={{ width: `${percent}%` }} /></span>
          </li>;
        })}
      </ol> : <p className={styles.empty}>该时段暂无记录。</p>}
    </section>
  );
}

function OverviewDetails({ activity, dayCount, comparison }: {
  activity: Awaited<ReturnType<typeof readSiteActivity>>;
  dayCount: number;
  comparison?: { previous: number; recent: number; peakHour: number };
}) {
  const change = comparison && comparison.previous ? 100 * (comparison.recent - comparison.previous) / comparison.previous : null;
  return <div className={styles.contentGrid}>
    <section className={styles.detail}>
      <header><h2>近 7 天流量对比</h2><small>截至昨天 · 页面浏览</small></header>
      {comparison ? <div className={styles.service}>
        <span>最近 7 天<strong>{number.format(comparison.recent)}</strong></span>
        <span>再前 7 天<strong>{number.format(comparison.previous)}</strong></span>
        <span>变化<strong>{change === null ? "—" : `${change > 0 ? "+" : ""}${change.toFixed(1)}%`}</strong></span>
      </div> : <p className={styles.empty}>需要连续 14 天的日志记录。</p>}
      {comparison && comparison.peakHour >= 0 && <p className={styles.cardNote}>最近 7 天最活跃时段 · {String(comparison.peakHour).padStart(2, "0")}:00–{String(comparison.peakHour + 1).padStart(2, "0")}:00</p>}
    </section>
    <section className={styles.detail}>
      <header><h2>浏览器访客</h2><small>{activity.recordedDays} / {dayCount} 天有记录</small></header>
      {activity.recordedDays ? <div className={styles.service}>
        <span>去重访客<strong>{number.format(activity.totalVisitors)}</strong></span>
        <span>新访客<strong>{number.format(activity.newVisitors)}</strong></span>
        <span>回访访客<strong>{number.format(activity.returningVisitors)}</strong></span>
      </div> : <p className={styles.empty}>功能启用后开始计数，可切换到「今天」查看。</p>}
      {!!activity.recordedDays && <p className={styles.cardNote}>同一浏览器在所选范围内只计一次。</p>}
    </section>
  </div>;
}

export default async function AnalyticsPage({ searchParams }: { searchParams: Promise<{ range?: string; ranking?: string; tab?: string }> }) {
  await requireAdminPage();
  const { range, ranking, tab } = await searchParams;
  const content = tab === "content";
  const period = ranges.find(({ key }) => key === range) ?? ranges[1];
  const selectedRanking = rankings.find(({ key }) => key === ranking)?.key ?? "pages";
  const today = period.key === "today";
  const now = new Date();
  const dates = trafficDates(period.days + Number(!today), now).slice(0, period.days);
  const [snapshot, games, activity] = await Promise.all([
    readSiteAnalytics(), content ? [] : listGames(), readSiteActivity(dates),
  ]);
  const comparisonRows = trafficDates(15, now).slice(0, 14).flatMap((date) => {
    const row = snapshot?.days[date];
    return row ? [row] : [];
  });
  const recent = comparisonRows.slice(7);
  const hours = Array.from({ length: 24 }, (_, hour) => recent.reduce((sum, row) => sum + (row.hours[hour] ?? 0), 0));
  const comparison = comparisonRows.length === 14 ? {
    previous: comparisonRows.slice(0, 7).reduce((sum, row) => sum + row.pageViews, 0),
    recent: recent.reduce((sum, row) => sum + row.pageViews, 0),
    peakHour: hours.reduce((busiest, views, hour) => views > (hours[busiest] ?? 0) ? hour : busiest, -1),
  } : undefined;
  const days = dates.map((date) => ({ date, row: snapshot?.days[date] }));
  const rows = days.flatMap(({ row }) => row ? [row] : []);
  const total = (key: "pageViews" | "requests" | "bytes" | "viewReports" | "serverErrors" | "clientErrors" | "botRequests" | "requestSeconds") =>
    rows.reduce((sum, row) => sum + row[key], 0);
  const views = total("pageViews");
  const requests = total("requests");
  const mobile = rows.reduce((sum, row) => sum + (row.devices.mobile ?? 0), 0);
  const averageLatency = requests ? Math.round(total("requestSeconds") * 1000 / requests) : 0;
  const currentHour = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Shanghai", hour: "2-digit", hourCycle: "h23" }).format(new Date(snapshot?.updatedAt ?? now)));
  const points = today
    ? Array.from({ length: currentHour + 1 }, (_, hour) => ({
      key: String(hour), label: `${String(hour).padStart(2, "0")}:00`,
      pageViews: rows[0]?.hours[hour] ?? 0, requests: rows[0]?.hourlyRequests?.[hour] ?? 0,
      bytes: rows[0]?.hourlyBytes?.[hour] ?? 0, viewReports: rows[0]?.hourlyViewReports?.[hour] ?? 0, partial: hour === currentHour,
    }))
    : days.flatMap(({ date, row }) => row ? [{
      key: date, label: date.slice(5), pageViews: row.pageViews, requests: row.requests, bytes: row.bytes, viewReports: row.viewReports,
    }] : []);
  const gameNames = new Map(games.map((game) => [`/games/${game.slug}`, game.title]));
  const pages = rank(rows, "pages");
  const pageName = (path: string) => gameNames.get(path) ?? pathLabels[path] ?? path;
  const rankedItems = selectedRanking === "sources" ? rank(rows, "sources")
    : selectedRanking === "games" ? pages.filter(([url]) => url.startsWith("/games/")) : pages;
  const rankedName = selectedRanking === "sources" ? (key: string) => sourceLabels[key] ?? key : pageName;
  const peak = points.reduce<(typeof points)[number] | undefined>(
    (highest, point) => !highest || point.pageViews > highest.pageViews ? point : highest, undefined,
  );
  const updated = snapshot ? new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(snapshot.updatedAt)) : null;
  const stale = snapshot && now.getTime() - Date.parse(snapshot.updatedAt) > 35 * 60_000;
  const summary = [
    { title: "页面浏览", value: number.format(views), note: peak?.pageViews ? `峰值 ${peak.label}，${number.format(peak.pageViews)} 次` : "当前范围" },
    { title: "源站请求", value: number.format(requests), note: `每次浏览 ${requestsPerView(requests, views)} · 目标 ≤ ${originRequestsTarget}` },
    { title: "源站传输量", value: rows.length ? transfer(total("bytes")) : "—", note: "Nginx 响应正文，按北京时间累计" },
    { title: "游戏阅读上报", value: number.format(total("viewReports")), note: "含重复上报" },
  ];

  return (
    <div className={`admin-page ${styles.analytics}`}>
      <header className={styles.pageHead}>
        <div><h1><Icon name="trending" size={29} />站长统计</h1><p>{dates[0]}{!today && ` 至 ${dates.at(-1)}`} · 北京时间</p></div>
        <div className={styles.controls}>
          <nav aria-label="统计时间范围">{ranges.map(({ key, label }) =>
            <Link key={key} href={`/admin/analytics?range=${key}${content ? "&tab=content" : `&ranking=${selectedRanking}`}`} aria-current={period.key === key ? "page" : undefined}>{label}</Link>,
          )}</nav>
          {!content && updated && <small>{stale ? "统计延迟 · " : ""}更新于 {updated}{today ? " · 今日数据未结束" : rows.length < days.length ? ` · ${days.length - rows.length} 天缺少记录` : ""}</small>}
        </div>
      </header>
      <nav className={styles.sectionTabs} aria-label="站长统计视图">
        <Link href={`/admin/analytics?range=${period.key}&ranking=${selectedRanking}`} aria-current={!content ? "page" : undefined}>流量总览</Link>
        <Link href={`/admin/analytics?range=${period.key}&tab=content`} aria-current={content ? "page" : undefined}>内容表现</Link>
      </nav>
      {content ? <ContentPerformance activity={activity} days={days.length} /> : !rows.length ? <>
        <OverviewDetails activity={activity} dayCount={days.length} comparison={comparison} />
        <section className={styles.detail}><h2>暂无流量统计</h2><p className={styles.empty}>{snapshot ? "这个日期范围内没有采集记录。" : "源站日志尚未生成统计快照。"}</p></section>
      </> : <>
        <div className={styles.summary}>{summary.map(({ title, value, note }) =>
          <div key={title}><span>{title}</span><strong>{value}</strong><small>{note}</small></div>,
        )}</div>
        <OverviewDetails activity={activity} dayCount={days.length} comparison={comparison} />
        <TrafficChart key={period.key} points={points} hourly={today} />
        <div className={styles.detailsGrid}>
          <Ranking selected={selectedRanking} period={period.key} rows={rankedItems.slice(0, 20)} label={rankedName} total={views} />
          <div className={styles.stack}>
            <section className={styles.detail}>
              <header><h2>访问设备</h2><small>按浏览器标识估算</small></header>
              <div className={styles.splitBar} aria-hidden="true"><span style={{ width: `${views ? 100 * mobile / views : 0}%` }} /></div>
              <div className={styles.deviceLegend}><span><i />桌面 <strong>{number.format(views - mobile)}</strong></span><span><i />移动 <strong>{number.format(mobile)}{views ? ` · ${(100 * mobile / views).toFixed(1)}%` : ""}</strong></span></div>
            </section>
            <section className={styles.detail}>
              <header><h2>源站状态</h2><small>识别到爬虫 {number.format(total("botRequests"))} 次</small></header>
              <div className={styles.service}><span>平均响应<strong>{averageLatency} ms</strong></span><span>请求错误 4xx<strong>{number.format(total("clientErrors"))}</strong></span><span>服务错误 5xx<strong>{number.format(total("serverErrors"))}</strong></span></div>
              <details className={styles.method}><summary>查看状态码分布</summary><div className={styles.codes}>{rank(rows, "statuses").slice(0, 7).map(([code, count]) =>
                <span key={code}><b>{code}</b> {number.format(count)}</span>,
              )}</div></details>
            </section>
          </div>
        </div>
        <details className={`${styles.detail} ${styles.daily}`}>
          <summary><span>每日明细</span><small>{days.length} 天 · 北京时间</small><Icon name="chevron-down" size={18} /></summary>
          <div className={styles.tableScroll} tabIndex={0} role="region" aria-label="每日统计明细">
            <table><thead><tr>{headings.map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
              <tbody>{[...days].reverse().map(({ date, row }) => <tr key={date}>
                <th scope="row">{date}</th>
                {row ? [number.format(row.pageViews), number.format(row.requests), requestsPerView(row.requests, row.pageViews), number.format(row.viewReports), transfer(row.bytes), row.mediaRedirects === undefined ? "—" : number.format(row.mediaRedirects), number.format(row.clientErrors), number.format(row.serverErrors), `${Math.round(1000 * row.requestSeconds / (row.requests || 1))} ms`].map((cell, index) => <td key={index}>{cell}</td>)
                  : <td colSpan={headings.length - 1}>暂无记录</td>}
              </tr>)}</tbody>
            </table>
          </div>
        </details>
        <details className={styles.method}><summary>统计口径</summary>
          <p>每次浏览回源按所选时段的源站请求总数除以页面浏览总数。两项都来自 Nginx 日志，页面浏览已排除可识别的爬虫和预取，Cloudflare 直接响应的请求也不会进入该日志。源站传输量累计 Nginx 响应正文的字节数，跳转后的实际图片流量以对象存储统计为准。独立访客按匿名浏览器 Cookie 去重。</p>
        </details>
      </>}
    </div>
  );
}
