"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";
import { Icon } from "@/components/icon";
import { resourceGroupLabels } from "@/lib/data";
import { mediaUrl } from "@/lib/media-url";
import { downloadCodeMaxLength, shareUrlMaxLength } from "@/lib/download-source";
import { resourceListItem, type ResourceListItem } from "@/lib/catalog";
import { adminPage } from "@/lib/pagination";
import { AdminPagination } from "./admin-pagination";
import type { DownloadSource, ResourceGroup, ResourceItem } from "@/lib/types";

const downloadIds: DownloadSource["id"][] = ["quark", "baidu", "xunlei", "mobile"];


function today() { return new Date().toISOString().slice(0, 10); }
const defaultCategory: Record<ResourceGroup, string> = { trainer: "游戏修改器", mod: "MOD整合", tools: "工具软件", save: "游戏存档" };
function blankResource(group: ResourceGroup = "tools"): ResourceItem { return { id: "", group, category: defaultCategory[group], name: "", description: "", content: [], version: "1.0", size: "", updated: today(), downloads: [], published: true }; }

function ResourceEditor({ resource, isNew, onClose, onSaved }: { resource: ResourceItem; isNew: boolean; onClose: () => void; onSaved: (resource: ResourceItem, originalId?: string) => void }) {
  const [owner,setOwner] = useState(resource.id);
  const [fileUrl, setFileUrl] = useState(resource.fileUrl || "");
  const [iconUrl, setIconUrl] = useState(resource.iconUrl || "");
  const [imageUrl, setImageUrl] = useState(resource.imageUrl || "");
  const [qrCodes, setQrCodes] = useState<Record<DownloadSource["id"], string>>(() => Object.fromEntries(downloadIds.map((id) => [id, resource.downloads?.find((source) => source.id === id)?.qrCode || ""])) as Record<DownloadSource["id"], string>);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  async function upload(file: File | undefined, target: "file" | "icon" | "image" = "file") {
    if (!file) return;
    if (!owner) { setMessage("请先填写资源标识"); return; }
    setUploading(true); setMessage("");
    const data = new FormData(); data.set("file", file); data.set("owner",owner); data.set("purpose",target);
    const response = await fetch("/api/admin/uploads", { method: "POST", body: data });
    const result = await response.json() as { data?: { url: string }; error?: string };
    if (response.ok && result.data) { if (target === "icon") setIconUrl(result.data.url); else if (target === "image") setImageUrl(result.data.url); else setFileUrl(result.data.url); } else setMessage(result.error || "上传失败");
    setUploading(false);
  }

  async function uploadQrCode(id: DownloadSource["id"], file?: File) {
    if (!file) return;
    if (!owner) { setMessage("请先填写资源标识"); return; }
    setUploading(true); setMessage("");
    const data = new FormData(); data.set("file", file); data.set("owner",owner); data.set("purpose",id);
    const response = await fetch("/api/admin/uploads", { method: "POST", body: data });
    const result = await response.json() as { data?: { url: string }; error?: string };
    if (response.ok && result.data) setQrCodes((current) => ({ ...current, [id]: result.data!.url }));
    else setMessage(result.error || "二维码上传失败");
    setUploading(false);
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || uploading) return;
    const saveAsDraft = (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "draft";
    setSaving(true); setMessage("");
    const data = new FormData(event.currentTarget);
    const published = data.get("published") === "on";
    const downloads = downloadIds.flatMap(id => {
      const enabled = data.get(`${id}Enabled`) === "on";
      const code = String(data.get(`${id}Code`) || "") || undefined;
      const shareUrl = String(data.get(`${id}ShareUrl`) || "") || undefined;
      const recommended = data.get(`${id}Recommended`) === "on";
      if (!enabled && ((!saveAsDraft && published) || !(qrCodes[id] || code || shareUrl || recommended))) return [];
      return [{ id, enabled, name: String(data.get(`${id}Name`) || ""), url: resource.downloads?.find(source => source.id === id)?.url || "", shareUrl, qrCode: qrCodes[id] || undefined, code, recommended }];
    });
    const payload = { saveAsDraft, id: data.get("id"), group: data.get("group"), category: data.get("category"), name: data.get("name"), description: data.get("description"), content: data.get("content"), iconUrl, imageUrl, version: data.get("version"), size: data.get("size"), updated: data.get("updated"), fileUrl, externalUrl: data.get("externalUrl"), downloads, published };
    try {
      const response = await fetch(isNew ? "/api/admin/resources" : `/api/admin/resources/${encodeURIComponent(resource.id)}`, { method: isNew ? "POST" : "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json() as { data?: ResourceItem; error?: string };
      if (!response.ok || !result.data) throw new Error(result.error || "保存失败");
      onSaved(result.data, isNew ? undefined : resource.id);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "保存失败");
    } finally {
      setSaving(false);
    }
  }

  const draftButton = (isNew || !resource.published) && <button className="admin-secondary-button" type="button" onClick={event => { const form = event.currentTarget.form; const submit = form?.querySelector<HTMLButtonElement>('[data-draft-submit]'); if (form && submit) form.requestSubmit(submit); }} disabled={saving || uploading}>保存到草稿箱</button>;

  return <div className="admin-editor-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}><section className="admin-editor" role="dialog" aria-modal="true" aria-labelledby="resource-editor-title"><header><div><span>{isNew ? "CREATE RESOURCE" : "EDIT RESOURCE"}</span><h2 id="resource-editor-title">{isNew ? "新增资源" : `编辑：${resource.name}`}</h2><p>可编辑文字详情、上传一张详情图，并配置多个网盘二维码。</p></div><button type="button" aria-label="关闭编辑器" onClick={onClose}><Icon name="x" /></button></header><form onSubmit={submit}><fieldset><legend>资源信息</legend><div className="admin-form-grid"><label>资源名称<input name="name" defaultValue={resource.name} required /></label><label>资源标识<input name="id" onChange={e => setOwner(e.target.value.trim())} defaultValue={resource.id} placeholder="resource-name" required /></label><label>所属板块<select name="group" defaultValue={resource.group}>{(Object.entries(resourceGroupLabels) as [ResourceGroup, string][]).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label><label>分类<input name="category" defaultValue={resource.category} required /></label><label>版本<input name="version" defaultValue={resource.version} required /></label><label>文件大小<input name="size" defaultValue={resource.size} required /></label><label>更新时间<input type="date" name="updated" defaultValue={resource.updated} required /></label><label className="admin-checkbox"><input type="checkbox" name="published" defaultChecked={resource.published} /><span>前台公开显示</span></label></div><label>简短介绍<textarea name="description" rows={3} defaultValue={resource.description} required /></label><label>内容详情（每行一个段落）<textarea name="content" rows={7} defaultValue={resource.content?.join("\n")} /></label></fieldset><fieldset><legend>列表图标与详情图片</legend><div className="admin-attachment-row"><label className="admin-file-button"><Icon name="upload" size={17} />{uploading ? "正在上传…" : "上传列表图标"}<input type="file" disabled={uploading} accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => upload(event.target.files?.[0], "icon")} /></label>{draftButton}<input aria-label="列表图标地址" value={iconUrl} onChange={(event) => setIconUrl(event.target.value)} placeholder="可填写 /uploads/... 或 https://..." /></div><div className="admin-resource-image">{imageUrl ? <img src={mediaUrl(imageUrl)} alt="当前详情图片" /> : <div><Icon name="sparkles" size={28} />尚未上传详情图片</div>}<label className="admin-file-button"><Icon name="upload" size={17} />{uploading ? "正在上传…" : "上传详情图片"}<input type="file" disabled={uploading} accept="image/png,image/jpeg,image/webp,image/gif" onChange={(event) => upload(event.target.files?.[0], "image")} /></label>{draftButton}</div></fieldset><fieldset><legend>多网盘下载</legend><p className="admin-field-help">为每条线路上传二维码、填写分享链接，或同时配置两者。启用后，访客可在下载弹窗中使用已配置的方式。</p><div className="admin-download-editors">{downloadIds.map((id) => { const source = resource.downloads?.find((item) => item.id === id); const label = id === "quark" ? "夸克网盘" : id === "baidu" ? "百度网盘" : id === "xunlei" ? "迅雷云盘" : "移动云盘"; const qrCode = qrCodes[id]; return <div key={id}><label className="admin-checkbox"><input name={`${id}Enabled`} type="checkbox" defaultChecked={!!source && source.enabled !== false} /><span>{label} · 启用此线路</span></label><label>显示名称<input name={`${id}Name`} defaultValue={source?.name || label} required /></label><div className="admin-qr-upload">{qrCode ? <img src={mediaUrl(qrCode)} alt={`${label}二维码`} /> : <div className="admin-qr-upload__empty"><Icon name="cloud" size={24} />尚未上传二维码</div>}<label className="admin-file-button"><Icon name="upload" size={17} />{uploading ? "正在上传…" : "上传二维码"}<input type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={uploading} onChange={(event) => uploadQrCode(id, event.target.files?.[0])} /></label>{draftButton}</div><label>网盘分享链接（选填）<input name={`${id}ShareUrl`} type="url" maxLength={shareUrlMaxLength} defaultValue={source?.shareUrl} placeholder="粘贴完整网盘链接" /></label><label>提取码 / 备注<input name={`${id}Code`} maxLength={downloadCodeMaxLength} defaultValue={source?.code} /></label><label className="admin-checkbox"><input name={`${id}Recommended`} type="checkbox" defaultChecked={source?.recommended} /><span>标记为推荐线路</span></label></div>; })}</div></fieldset><fieldset><legend>旧版附件与外链</legend><div className="admin-attachment-row"><label className="admin-file-button"><Icon name="download" size={17} />{uploading ? "正在上传…" : "上传附件"}<input type="file" disabled={uploading} accept=".zip,.7z,.rar,.pdf,.txt,.json,.jpg,.jpeg,.png,.webp,.gif" onChange={(event) => upload(event.target.files?.[0])} /></label>{draftButton}<input aria-label="已上传附件地址" value={fileUrl} onChange={(event) => setFileUrl(event.target.value)} placeholder="上传后自动填写" /></div><label>外部下载地址<input name="externalUrl" type="url" defaultValue={resource.externalUrl} placeholder="https://…" /></label><small className="admin-field-help">仅用于兼容旧资源；启用网盘线路后，前台优先显示多网盘下载。</small></fieldset>{message && <p className="admin-form-message is-error" role="alert">{message}</p>}<footer><button className="admin-secondary-button" type="button" onClick={onClose}>取消</button>{draftButton}<button className="admin-primary-button" type="submit" disabled={saving || uploading}>{saving ? "正在保存…" : "保存资源"}<Icon name="check" size={17} /></button><button hidden type="submit" value="draft" formNoValidate data-draft-submit /></footer></form></section></div>;
}

export function ResourceManager({ initialResources, initialCreate = false, initialDraft }: { initialResources: ResourceListItem[]; initialCreate?: boolean; initialDraft?: ResourceItem }) {
  const router = useRouter();
  const [resources, setResources] = useState(initialResources);
  const [editing, setEditing] = useState<ResourceItem | null>(initialDraft ?? null);
  const [creating, setCreating] = useState(initialCreate);
  const [query, setQuery] = useState("");
  const [group, setGroup] = useState<ResourceGroup | "all">("all");
  const [page, setPage] = useState(1);
  const [notice, setNotice] = useState("");
  const filtered = useMemo(() => resources.filter((item) => (group === "all" || item.group === group) && `${item.name} ${item.category} ${item.id}`.toLowerCase().includes(query.toLowerCase())), [resources, group, query]);
  const { pageCount, current: currentPage, items: pageItems } = adminPage(filtered, page);
  const [loading, setLoading] = useState(false);

  async function edit(id: string) {
    setLoading(true);
    try {
      const response = await fetch(`/api/admin/resources/${encodeURIComponent(id)}`);
      const { data, error } = await response.json() as { data?: ResourceItem; error?: string };
      if (!response.ok || !data) throw new Error(error || "加载资源资料失败");
      setEditing(data);
    } catch (error) { setNotice((error as Error).message); }
    finally { setLoading(false); }
  }

  function changeGroup(nextGroup: ResourceGroup | "all") {
    setGroup(nextGroup);
    setPage(1);
  }

  function saved(resource: ResourceItem, originalId?: string) {
    setResources((items) => originalId ? items.map((item) => item.id === originalId ? resourceListItem(resource) : item) : [resourceListItem(resource), ...items]);
    if (group !== "all" && group !== resource.group) changeGroup(resource.group);
    if (!originalId) setPage(1);
    setEditing(null);
    setCreating(false);
    if (initialDraft) router.replace("/admin/resources");
    setNotice(resource.published ? `${resource.name} 已保存` : "资源草稿已保存，可在草稿箱继续编辑。");
    router.refresh();
  }
  async function remove(resource: ResourceListItem) { if (!window.confirm(`确定删除“${resource.name}”吗？上传的附件需要在文件库中单独删除。`)) return; const response = await fetch(`/api/admin/resources/${encodeURIComponent(resource.id)}`, { method: "DELETE" }); if (response.ok) { setResources((items) => items.filter((item) => item.id !== resource.id)); setNotice(`${resource.name} 已删除`); router.refresh(); } else { const result = await response.json() as { error?: string }; setNotice(result.error || "删除失败"); } }

  return <><div className="admin-toolbar"><label className="admin-search"><Icon name="search" size={18} /><input aria-label="搜索资源" value={query} onChange={(event) => { setQuery(event.target.value); setPage(1); }} placeholder="搜索资源名称…" /></label><div className="admin-segmented"><button className={group === "all" ? "is-active" : ""} aria-pressed={group === "all"} onClick={() => changeGroup("all")} type="button">全部</button>{(Object.entries(resourceGroupLabels) as [ResourceGroup, string][]).map(([key, label]) => <button key={key} className={group === key ? "is-active" : ""} aria-pressed={group === key} type="button" onClick={() => changeGroup(key)}>{label}</button>)}</div><button className="admin-primary-button" type="button" onClick={() => setCreating(true)}>新增资源<Icon name="arrow-right" size={17} /></button><Link className="admin-drafts-link" href="/admin/history?tab=drafts">草稿箱</Link></div>{notice && <p className="admin-form-message is-success" role="status">{notice}</p>}<div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>资源</th><th>板块 / 分类</th><th>版本</th><th>下载</th><th>操作</th></tr></thead><tbody>{pageItems.map((resource) => <tr key={resource.id}><td><strong>{resource.name}</strong><small>{resource.description}</small></td><td><strong>{resourceGroupLabels[resource.group]}</strong><small>{resource.category}</small></td><td><strong>{resource.version}</strong><small>{resource.size} · {resource.updated}</small></td><td><span className={`admin-status ${resource.published ? "is-published" : "is-draft"}`}>{resource.published ? "已发布" : "草稿"}</span><small>{resource.downloadLabel}</small></td><td><div className="admin-row-actions"><a href={`/resources/${resource.id}`} target="_blank" rel="noreferrer" aria-label={`预览${resource.name}`}><Icon name="eye" size={16} /></a><button type="button" disabled={loading} onClick={() => edit(resource.id)}>编辑</button><button className="is-danger" type="button" onClick={() => remove(resource)}>删除</button></div></td></tr>)}</tbody></table>{filtered.length === 0 && <div className="admin-empty">没有匹配的资源。</div>}</div>
    <AdminPagination page={currentPage} pageCount={pageCount} onPage={setPage} />
    {creating && <ResourceEditor resource={blankResource(group === "all" ? "tools" : group)} isNew onClose={() => setCreating(false)} onSaved={saved} />}{editing && <ResourceEditor resource={editing} isNew={false} onClose={() => { setEditing(null); if (initialDraft) router.replace("/admin/resources"); }} onSaved={saved} />}</>;
}
