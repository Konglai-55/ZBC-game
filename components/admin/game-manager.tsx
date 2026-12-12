"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { formatGameDate, gameResourceGroups, platformMeta, resourceGroupLabels } from "@/lib/data";
import type { DownloadSource, Game, GameDraft, Platform, ResourceItem } from "@/lib/types";
import { mediaUrl } from "@/lib/media-url";
import { downloadCodeMaxLength, shareUrlMaxLength } from "@/lib/download-source";
import { type GameSummary, summary } from "@/lib/catalog";
import { adminPage } from "@/lib/pagination";
import { AdminPagination } from "./admin-pagination";

const downloadIds: DownloadSource["id"][] = ["quark", "baidu", "xunlei", "mobile"];

function blankGame(platform: Platform = "pc"): Game {
  return {
    slug: "", title: "", englishTitle: "", tagline: "", platform, category: "动作冒险", genre: "", size: "", updated: formatGameDate(), badge: "新游", score: 8, views: 0, featured: false, cover: "", description: [],
    requirements: { minimum: [], recommended: [] },
    downloads: [
      { id: "quark", name: "夸克网盘", url: "https://pan.quark.cn/", recommended: true },
      { id: "baidu", name: "百度网盘", url: "https://pan.baidu.com/" },
      { id: "xunlei", name: "迅雷云盘", url: "https://pan.xunlei.com/" },
      { id: "mobile", name: "移动云盘", url: "https://yun.139.com/" },
    ],
  };
}

async function responsePayload(response: Response) {
  return await response.json() as { data?: Game; error?: string };
}

type ResourceChoice = Pick<ResourceItem, "id" | "name" | "group" | "version" | "published"> & { referenceId: string };

function RelatedResourcePicker({ resources, selected, onChange }: {
  resources: ResourceChoice[];
  selected: string[];
  onChange: (id: string) => void;
}) {
  const [page, setPage] = useState(1);
  const [loadingGame, setLoadingGame] = useState(false);
  const [query, setQuery] = useState("");
  const term = query.trim().toLowerCase();
  return <fieldset>
    <legend>关联资源</legend>
    <p className="admin-field-help">从资源管理中勾选本游戏的 MOD、修改器或存档。前台只显示已发布的资源。</p>
    <label>查找资源<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="输入资源名称或标识…" /></label>
    <div className="admin-game-resource-grid">
      {gameResourceGroups.map((group) => {
        const choices = resources.filter((item) => item.group === group);
        const visible = choices.filter((item) => selected.includes(item.referenceId) || `${item.name} ${item.id}`.toLowerCase().includes(term));
        return <section key={group} aria-labelledby={`resource-picker-${group}`}>
          <h3 id={`resource-picker-${group}`}>{resourceGroupLabels[group]}<small>已选 {choices.filter(({ referenceId }) => selected.includes(referenceId)).length}</small></h3>
          {visible.length ? <div className="admin-game-resource-options">
            {visible.map((item) => <label className="admin-checkbox" key={item.id}>
              <input type="checkbox" checked={selected.includes(item.referenceId)} onChange={() => onChange(item.referenceId)} />
              <span>{item.name}<small>{item.version}{item.published ? "" : " · 草稿"}</small></span>
            </label>)}
          </div> : <p>{choices.length ? "没有匹配的资源" : "资源库暂无此类资源"}</p>}
        </section>;
      })}
    </div>
  </fieldset>;
}

function GameEditor({ game, initialDraftId, isNew, onClose, onSaved }: {
  game: Game; initialDraftId?: string; isNew: boolean; onClose: () => void; onSaved: (game: Game, originalSlug?: string) => void;
}) {
  const [draftId, setDraftId] = useState(initialDraftId);
  const [draftNotice, setDraftNotice] = useState("");
  const [resources, setResources] = useState<ResourceChoice[]>([]);
  const [resourceError, setResourceError] = useState(false);
  const [resourceRequest, setResourceRequest] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/games?related=1", { signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("资源加载失败");
      const { data } = await response.json() as { data: ResourceChoice[] };
      if (!controller.signal.aborted) setResources(data);
    }).catch(() => { if (!controller.signal.aborted) setResourceError(true); });
    return () => controller.abort();
  }, [resourceRequest]);
  const [owner,setOwner] = useState(game.slug);
  const [cover, setCover] = useState(game.cover || "");
  const [videoUrl, setVideoUrl] = useState(game.videoUrl || "");
  const [qrCodes, setQrCodes] = useState<Record<DownloadSource["id"], string>>(() => Object.fromEntries(downloadIds.map((id) => [id, game.downloads.find((source) => source.id === id)?.qrCode || ""])) as Record<DownloadSource["id"], string>);
  const [uploading, setUploading] = useState<"cover" | DownloadSource["id"]>();
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [platform, setPlatform] = useState<Platform>(game.platform);
  const [resourceIds, setResourceIds] = useState(() => game.resourceIds ?? []);

  function toggleResource(id: string) {
    setResourceIds((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);
  }

  async function uploadMedia(purpose: NonNullable<typeof uploading>, file?: File) {
    if (!file) return;
    if (!owner) { setMessage("请先填写游戏标识"); return; }
    setUploading(purpose);
    setMessage("");
    const formData = new FormData();
    formData.set("file", file);
    formData.set("owner", game.uploadFolder ?? owner);
    formData.set("purpose", purpose);
    try {
      const response = await fetch("/api/admin/uploads", { method: "POST", body: formData });
      const { data, error } = await response.json().catch(() => ({})) as { data?: { url: string }; error?: string };
      if (!response.ok || !data) throw new Error(error || "上传失败，请重试");
      if (purpose === "cover") setCover(data.url);
      else setQrCodes((current) => ({ ...current, [purpose]: data.url }));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "上传失败，请重试");
    } finally {
      setUploading(undefined);
    }
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;
    const saveAsDraft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    setSaving(true);
    setMessage("");
    setDraftNotice("");
    const data = new FormData(event.currentTarget);
    const downloads = downloadIds.map((id) => {
      const enabled = data.get(`${id}Enabled`) === "on";
      const code = String(data.get(`${id}Code`) || "") || undefined;
      const shareUrl = String(data.get(`${id}ShareUrl`) || "") || undefined;
      const recommended = data.get(`${id}Recommended`) === "on";
      if (!enabled && (!saveAsDraft || !(qrCodes[id] || code || shareUrl || recommended))) return null;
      return { id, enabled, name: String(data.get(`${id}Name`) || ""), url: game.downloads.find((source) => source.id === id)?.url || "", shareUrl, qrCode: qrCodes[id] || undefined, code, recommended };
    }).filter((source): source is NonNullable<typeof source> => Boolean(source));
    const payload = {
      slug: data.get("slug"), title: data.get("title"), englishTitle: data.get("englishTitle"), tagline: data.get("tagline"), platform: data.get("platform"), category: data.get("category"), series: data.get("series"), genre: data.get("genre"), size: data.get("size"), updated: data.get("updated"), publishedAt: data.get("publishedAt"), badge: data.get("badge"), score: Number(data.get("score")), featured: data.get("featured") === "on", cover, description: data.get("description"),
      requirements: { minimum: data.get("minimum"), recommended: data.get("recommended") }, downloads, resourceIds,
      otome: data.has("otome"), textLinks: data.get("textLinks"),
      videoUrl: platform === "pc" ? videoUrl : undefined, pinned: data.get("pinned") === "on",
    };
    try {
      if (saveAsDraft) {
        const response = await fetch("/api/admin/games/drafts", {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: draftId, game: payload }),
        });
        const result = await response.json() as { data?: GameDraft; error?: string };
        if (!response.ok || !result.data) throw new Error(result.error || "草稿保存失败");
        setDraftId(result.data.id);
        setDraftNotice("草稿已保存，可在草稿箱继续编辑。");
        return;
      }
      const response = await fetch(isNew ? "/api/admin/games" : `/api/admin/games/${encodeURIComponent(game.slug)}`, {
        method: isNew ? "POST" : "PUT", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...payload, draftId }),
      });
      const result = await responsePayload(response);
      if (!response.ok || !result.data) throw new Error(result.error || "保存失败");
      onSaved(result.data, isNew ? undefined : game.slug);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存失败");
    } finally { setSaving(false); }
  }

  const draftButton = isNew && <button className="admin-secondary-button" type="button" onClick={event => { const form = event.currentTarget.form; const submit = form?.querySelector<HTMLButtonElement>('[data-draft-submit]'); if (form && submit) form.requestSubmit(submit); }} disabled={saving || Boolean(uploading)}>保存到草稿箱</button>;

  return <div className="admin-editor-backdrop"><section className="admin-editor" role="dialog" aria-modal="true" aria-labelledby="game-editor-title"><header><div><span>{isNew ? "CREATE GAME" : "EDIT GAME"}</span><h2 id="game-editor-title">{isNew ? "新增游戏" : `编辑：${game.title}`}</h2><p>游戏资料保存后会立即同步到前台页面。</p></div><button type="button" aria-label="关闭编辑器" disabled={saving || Boolean(uploading)} onClick={onClose}><Icon name="x" /></button></header><form onSubmit={submit}><label>游戏系列<input name="series" maxLength={80} defaultValue={game.series} /></label>
    <fieldset><legend>基本信息</legend><div className="admin-form-grid admin-form-grid--3"><label>中文名称<input name="title" defaultValue={game.title} required /></label><label>英文名称<input name="englishTitle" defaultValue={game.englishTitle} required /></label><label>地址标识<input name="slug" onChange={event => setOwner(event.target.value.trim())} defaultValue={game.slug} placeholder="game-name" required /></label><label>游戏平台<select name="platform" value={platform} onChange={(event) => setPlatform(event.target.value as Platform)}>{platformMeta.map((item) => <option value={item.key} key={item.key}>{item.label}</option>)}</select></label><label>分类<input name="category" defaultValue={game.category} required /></label><label>具体类型<input name="genre" defaultValue={game.genre} required /></label><label>文件大小<input name="size" defaultValue={game.size} placeholder="例如 25 GB" required /></label><label>上架时间<input name="publishedAt" type="date" defaultValue={game.publishedAt ? formatGameDate(new Date(game.publishedAt)) : isNew ? "" : game.updated} /><small className="admin-field-help">新游戏留空时使用发布当天。</small></label><label>更新时间<input name="updated" type="date" defaultValue={game.updated} required /></label><label>状态标签<select name="badge" defaultValue={game.badge}><option>新游</option><option>更新</option><option>热门</option><option>精选</option></select></label><label>评分<input name="score" type="number" min="0" max="10" step="0.1" defaultValue={game.score} required /></label><label>真实阅读量（自动统计）<input type="number" value={game.views} readOnly title="由前台真实访问自动统计" /></label></div><div className="admin-game-placement"><label className="admin-checkbox"><input name="featured" type="checkbox" defaultChecked={game.featured} /><span>设为首页精选</span></label>{platform === "pc" && <label className="admin-checkbox"><input name="pinned" type="checkbox" defaultChecked={game.pinned} /><span>置顶到必玩电脑游戏</span></label>}</div>{platform === "pc" && <label className="admin-checkbox"><input type="checkbox" name="otome" defaultChecked={game.otome} /><span>乙女系列</span></label>}<label>一句话介绍<textarea name="tagline" rows={2} defaultValue={game.tagline} required /></label><label>游戏介绍（每行一个段落）<textarea name="description" rows={5} defaultValue={game.description.join("\n")} required /></label></fieldset>
    <fieldset><legend>封面图片</legend><div className="admin-cover-upload">{cover ? <Image src={mediaUrl(cover)} alt="当前游戏封面" width={320} height={150} /> : <div><Icon name="gamepad" size={28} />尚未上传封面</div>}<div><label className="admin-file-button"><Icon name="download" size={17} />{uploading === "cover" ? "正在上传…" : "选择并上传封面"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={Boolean(uploading)} onChange={(event) => uploadMedia("cover", event.target.files?.[0])} /></label>{draftButton}<input aria-label="封面对象存储地址" value={cover} readOnly placeholder="上传后自动填写" /><small>支持 JPG、PNG、WebP、GIF；图片将直接上传至对象存储。</small></div></div></fieldset>
    {platform === "pc" && <fieldset>
      <legend>游戏视频（选填）</legend>
      <label>视频链接<input name="videoUrl" value={videoUrl} onChange={(event) => setVideoUrl(event.target.value)} maxLength={2000} placeholder="B 站视频网页地址或 HTTPS MP4 直链" /></label>
      <p className="admin-field-help">仅支持视频链接。清空链接并保存可移除播放器。</p>
    </fieldset>}
    {platform === "pc" && <fieldset><legend>系统配置</legend><div className="admin-form-grid"><label>最低配置（每行一项）<textarea name="minimum" rows={6} defaultValue={game.requirements?.minimum.join("\n")} /></label><label>推荐配置（每行一项）<textarea name="recommended" rows={6} defaultValue={game.requirements?.recommended.join("\n")} /></label></div></fieldset>}
    {resourceError && <p role="alert">关联资源加载失败。<button type="button" onClick={() => { setResourceError(false); setResourceRequest(value => value + 1); }}>重试</button></p>}
    <RelatedResourcePicker resources={resources} selected={resourceIds} onChange={toggleResource} />
    <fieldset><legend>网盘二维码</legend>
      <label>文字链接
        <select name="textLinks" defaultValue={game.textLinks ?? "all"}>
          <option value="all">开启（所有设备）</option>
          <option value="mobile">仅手机端开启</option>
          <option value="off">关闭（仅扫码）</option>
        </select>
      </label>
      <p className="admin-field-help">控制本游戏所有线路的“打开网盘”和“复制链接”。关闭时只展示有二维码的线路，已填链接会保留。</p>
      <p className="admin-field-help">为每条线路上传二维码、填写分享链接，或同时配置两者。启用后，访客可在下载弹窗中使用已配置的方式。</p><div className="admin-download-editors">{downloadIds.map((id) => { const source = game.downloads.find((item) => item.id === id); const label = id === "quark" ? "夸克网盘" : id === "baidu" ? "百度网盘" : id === "xunlei" ? "迅雷云盘" : "移动云盘"; const qrCode = qrCodes[id]; return <div key={id}><label className="admin-checkbox"><input name={`${id}Enabled`} type="checkbox" defaultChecked={!!source && source.enabled !== false} /><span>{label} · 启用此线路</span></label><label>显示名称<input name={`${id}Name`} defaultValue={source?.name || label} required /></label><div className="admin-qr-upload">{qrCode ? <Image src={mediaUrl(qrCode)} alt={`${label}二维码`} width={92} height={92} /> : <div className="admin-qr-upload__empty"><Icon name="cloud" size={24} />尚未上传二维码</div>}<label className="admin-file-button"><Icon name="upload" size={17} />{uploading === id ? "正在上传…" : "上传二维码"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={Boolean(uploading)} onChange={(event) => uploadMedia(id, event.target.files?.[0])} /></label>{draftButton}</div><label>网盘分享链接（选填）<input name={`${id}ShareUrl`} type="url" maxLength={shareUrlMaxLength} defaultValue={source?.shareUrl} placeholder="粘贴完整网盘链接" /></label><label>提取码 / 备注<input name={`${id}Code`} maxLength={downloadCodeMaxLength} defaultValue={source?.code} /></label><label className="admin-checkbox"><input name={`${id}Recommended`} type="checkbox" defaultChecked={source?.recommended} /><span>标记为推荐线路</span></label></div>; })}</div></fieldset>
    {message && <p className="admin-form-message is-error" role="alert">{message}</p>}<footer>{draftNotice && <span role="status">{draftNotice}</span>}{draftButton}<button className="admin-primary-button" type="submit" disabled={saving || Boolean(uploading)}>{saving ? "正在保存…" : "保存游戏"}<Icon name="check" size={17} /></button><button hidden type="submit" value="draft" formNoValidate data-draft-submit /></footer>
  </form></section></div>;
}

export function GameManager({ initialGames, initialDraft, initialCreate = false }: {
  initialGames: GameSummary[]; initialDraft?: GameDraft; initialCreate?: boolean;
}) {
  const router = useRouter();
  const [games, setGames] = useState(initialGames);
  const [editing, setEditing] = useState<Game | null>(null);
  const [creating, setCreating] = useState(initialCreate || Boolean(initialDraft));
  const [page, setPage] = useState(1);
  const [loadingGame, setLoadingGame] = useState(false);
  const [query, setQuery] = useState("");
  const [platform, setPlatform] = useState<Platform | "all">("pc");
  const [category, setCategory] = useState("");
  const [notice, setNotice] = useState("");
  const platformGames = useMemo(() => games.filter((game) => platform === "all" || game.platform === platform), [games, platform]);
  const categories = useMemo(() => [...new Set(platformGames.map((game) => game.category).filter(Boolean))].sort((a, b) => a.localeCompare(b, "zh-CN")), [platformGames]);
  const filtered = useMemo(() => platformGames.filter((game) => (!category || game.category === category) && `${game.title} ${game.englishTitle} ${game.slug}`.toLowerCase().includes(query.trim().toLowerCase())), [platformGames, category, query]);

  const visible = adminPage(filtered, page);

  async function edit(slug: string) {
    setLoadingGame(true);
    try {
      const response = await fetch(`/api/admin/games/${encodeURIComponent(slug)}`);
      const { data, error } = await responsePayload(response);
      if (!response.ok || !data) throw new Error(error || "加载游戏资料失败");
      setEditing(data);
    } catch (error) { setNotice((error as Error).message); }
    finally { setLoadingGame(false); }
  }

  function closeNew() {
    setCreating(false);
    if (initialDraft) router.replace("/admin/games");
  }

  function saved(game: Game, originalSlug?: string) {
    setGames((items) => originalSlug ? items.map((item) => item.slug === originalSlug ? summary(game) : item) : [summary(game), ...items.filter(item => item.slug !== game.slug)]);
    if (platform !== "all") setPlatform(game.platform);
    if (category && category !== game.category) setCategory("");
    setEditing(null); closeNew(); setPage(1); setNotice(`《${game.title}》已保存`); router.refresh();
  }

  async function remove(game: GameSummary) {
    if (!window.confirm(`确定删除《${game.title}》吗？游戏将移入回收站，可在文件库检查关联文件。`)) return;
    const response = await fetch(`/api/admin/games/${encodeURIComponent(game.slug)}`, { method: "DELETE" });
    if (response.ok) { setGames((items) => items.filter((item) => item.slug !== game.slug)); setNotice(`《${game.title}》已删除`); router.refresh(); }
    else { const payload = await responsePayload(response); setNotice(payload.error || "删除失败"); }
  }

  return <>
    <nav className="admin-game-platforms" aria-label="游戏平台分类">
      {platformMeta.map((item) => <button key={item.key} className={platform === item.key ? "is-active" : ""} type="button" aria-pressed={platform === item.key} onClick={() => { setPlatform(item.key); setCategory(""); setPage(1); }}><span>{item.label}</span><small>{games.filter((game) => game.platform === item.key).length}</small></button>)}
      <button className={platform === "all" ? "is-active" : ""} type="button" aria-pressed={platform === "all"} onClick={() => { setPlatform("all"); setCategory(""); setPage(1); }}><span>全部游戏</span><small>{games.length}</small></button>
      <Link className="admin-drafts-link" href="/admin/history?tab=drafts"><Icon name="book" size={16} />草稿箱</Link>
    </nav>
    <div className="admin-toolbar"><label className="admin-search"><Icon name="search" size={18} /><input aria-label="搜索游戏" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="搜索名称或标识…" /></label><select className="admin-game-category" aria-label="游戏类型" value={category} onChange={(event) => { setCategory(event.target.value); setPage(1); }}><option value="">全部游戏类型</option>{categories.map((item) => <option key={item} value={item}>{item}</option>)}</select><span className="admin-game-result" role="status">当前显示 {filtered.length} 款</span><button className="admin-primary-button" type="button" onClick={() => setCreating(true)}>新增游戏<Icon name="arrow-right" size={17} /></button></div>{notice && <p className="admin-form-message is-success" role="status">{notice}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>游戏</th><th>平台 / 分类</th><th>大小 / 上架 / 更新</th><th>状态 / 阅读</th><th>操作</th></tr></thead><tbody>{visible.items.map((game) => <tr key={game.slug}><td><div className="admin-game-cell">{game.cover && <Image src={mediaUrl(game.cover)} alt="" width={92} height={43} />}<span><strong>{game.title}</strong><small>{game.englishTitle}</small></span></div></td><td><strong>{platformMeta.find((item) => item.key === game.platform)?.label}</strong><small>{game.category} · {game.genre}</small></td><td><strong>{game.size}</strong><small>上架 {game.publishedAt ? formatGameDate(new Date(game.publishedAt)) : game.updated}</small><small>更新 {game.updated}</small></td><td><span className="admin-status is-published">{game.badge}</span><small>{game.views.toLocaleString("zh-CN")} 次真实阅读</small>{game.featured && <small>首页精选</small>}{game.pinned && <small>必玩电脑游戏置顶</small>}</td><td><div className="admin-row-actions"><a href={`/games/${game.slug}`} target="_blank" aria-label={`预览${game.title}`}><Icon name="eye" size={16} /></a><button type="button" disabled={loadingGame} onClick={() => edit(game.slug)}>编辑</button><Link href={`/admin/uploads?folder=${encodeURIComponent(game.uploadFolder ?? game.slug)}`}>文件</Link><button className="is-danger" type="button" onClick={() => remove(game)}>删除</button></div></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="admin-empty">{query || category ? "当前分类没有匹配的游戏，请调整关键词或游戏类型。" : "这个分类还没有游戏，可点击“新增游戏”添加。"}</div>}</div><AdminPagination page={visible.current} pageCount={visible.pageCount} onPage={setPage} />
    {creating && <GameEditor game={initialDraft?.game ?? blankGame(platform === "all" ? "pc" : platform)}
      initialDraftId={initialDraft?.id} isNew onClose={closeNew} onSaved={saved} />}
    {editing && <GameEditor game={editing} isNew={false} onClose={() => setEditing(null)} onSaved={saved} />}
  </>;
}
