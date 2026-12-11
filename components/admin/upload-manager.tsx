"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Icon } from "@/components/icon";
import { mediaUrl } from "@/lib/media-url";
import { adminPage } from "@/lib/pagination";
import { AdminPagination } from "./admin-pagination";
import type { UploadRecord } from "@/lib/types";

type Folder = { id: string; name: string };

export function UploadFolders({ folders }: { folders: Folder[] }) {
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(1);
  const query = term.trim().toLowerCase();
  const matches = folders.filter(folder => folder.name.toLowerCase().includes(query) || folder.id.includes(query));
  const visible = adminPage(matches, page);

  return <>
    <div className="admin-toolbar">
      <label className="admin-search"><Icon name="search" size={18} /><input type="search" aria-label="搜索游戏文件夹" placeholder="搜索游戏名或标识…" value={term} onChange={event => { setTerm(event.target.value); setPage(1); }} /></label>
      <span>{matches.length} 个文件夹</span>
    </div>
    <div className="admin-folder-grid">{visible.items.map(folder => <Link key={folder.id} href={`/admin/uploads?folder=${encodeURIComponent(folder.id)}`} prefetch={false}>
      <Icon name="folder" size={25} /><strong>{folder.name}</strong><Icon name="arrow-right" size={16} />
    </Link>)}</div>
    {!matches.length && <p className="admin-empty">没有匹配的文件夹。</p>}
    <AdminPagination page={visible.current} pageCount={visible.pageCount} onPage={setPage} />
  </>;
}

export function UploadManager({ folder, name, canUpload }: { folder: string; name: string; canUpload: boolean }) {
  const endpoint = `/api/admin/uploads?folder=${encodeURIComponent(folder)}`;
  const [items,setItems] = useState<UploadRecord[]>([]);
  const [loading,setLoading] = useState(true);
  const [loadNotice,setLoadNotice] = useState("");
  const [reload,setReload] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    fetch(endpoint, { signal: request.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "文件库加载失败。");
      if (!request.signal.aborted) { setItems(result.data); setLoadNotice(result.warning || ""); }
    }).catch(error => {
      if (!request.signal.aborted) setLoadNotice(error.message || "文件库加载失败。");
    }).finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [endpoint, reload]);
  const [term,setTerm] = useState("");
  const [unused,setUnused] = useState(false);
  const [page,setPage] = useState(1);
  const [selected,setSelected] = useState<string[]>([]);
  const [purpose,setPurpose] = useState("file");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const matches = items.filter(item => (!unused || (item.kind === "image" && !item.referenced))
    && item.name.toLowerCase().includes(term.trim().toLowerCase()));
  const { items: visible, current, pageCount } = adminPage(matches, page);
  const unlinked = items.filter(item => !item.referenced);
  async function recycle(urls: string[]) {
    if (!urls.length || !confirm(`将 ${urls.length} 个未引用文件移入回收站？`)) return;
    setBusy(true);
    try {
      for (let i = 0; i < urls.length; i += 200) {
        const batch = urls.slice(i, i + 200);
        const response = await fetch(endpoint, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls: batch }) });
        if (!response.ok) throw new Error((await response.json()).error);
        setItems(all => all.filter(item => !batch.includes(item.url)));
        setSelected(all => all.filter(url => !batch.includes(url)));
      }
      setSelected([]); setNotice("已移入回收站");
    } catch(error) { setNotice((error as Error).message); } finally { setBusy(false); }
  }
  async function upload(file?: File) {
    if (!file) return;
    setBusy(true);
    try {
      const data = new FormData();
      data.set("file",file); data.set("owner",folder); data.set("purpose",purpose);
      const response = await fetch("/api/admin/uploads", { method: "POST", body:data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setItems(all => [result.data,...all.filter(item => item.url !== result.data.url)]);
      setNotice("上传完成"); setPage(1);
    } catch(error) { setNotice((error as Error).message); } finally { setBusy(false); }
  }
  return <>
    <div className="admin-toolbar">
      <Link className="admin-secondary-button" href="/admin/uploads">返回文件夹</Link>
      <h2 className="admin-folder-title"><Icon name="folder" size={22} />{name}</h2>
      <button type="button" disabled={loading || busy || !unlinked.length} onClick={() => recycle(unlinked.map(item => item.url))}>清理文件夹内未引用素材（{unlinked.length}）</button>
    </div>
    {loading && <p role="status">正在读取文件清单…</p>}
    {loadNotice && <p role="alert">{loadNotice} <button type="button" disabled={loading} onClick={() => { setLoading(true); setReload(value => value + 1); }}>重试</button></p>}
    {canUpload && <div className="admin-toolbar">
    <select aria-label="文件用途" value={purpose} onChange={e => setPurpose(e.target.value)}>{Object.entries({ file:"通用附件",cover:"主图",baidu:"百度",quark:"夸克",mobile:"移动",xunlei:"迅雷" }).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
    <label className="admin-file-button">上传文件<input disabled={busy || loading} type="file" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label></div>}
    <div className="admin-toolbar"><input aria-label="搜索文件" type="search" placeholder="搜索文件名、游戏标识或用途" value={term} onChange={e => { setTerm(e.target.value);setPage(1);setSelected([]); }} />
    <label><input type="checkbox" checked={unused} onChange={e => {setUnused(e.target.checked);setPage(1);setSelected([]);}} /> 仅未被引用图片</label><span>{matches.length} 个文件</span>
    <button onClick={() => setSelected(visible.filter(item => !item.referenced).map(item => item.url))}>选择本页未引用文件</button>
    <button disabled={!selected.length || busy} onClick={() => recycle(selected)}>移入回收站（{selected.length}）</button></div>
    <p role="status">{notice}</p><div className="admin-file-grid">{visible.map(item => <article className="admin-file-card" key={item.url}>
      {item.kind === "image" && <img src={item.url.startsWith("/uploads/") ? item.url : mediaUrl(item.url)} alt="" loading="lazy" width={240} height={110} style={{ objectFit:"contain" }} />}
      <div><label><input type="checkbox" disabled={!!item.referenced || busy} checked={selected.includes(item.url)} onChange={e => setSelected(e.target.checked ? [...selected,item.url] : selected.filter(url => url !== item.url))} /><span>{item.name.split("/").at(-1)}</span></label>
      <small>{item.referenced ? "已引用" : "未引用"} · {Math.ceil(item.size/1024)} KB</small></div><footer><a href={item.kind === "image" && !item.url.startsWith("/uploads/") ? mediaUrl(item.url) : item.url} target="_blank" rel="noreferrer">预览 / 下载</a>
      <button disabled={busy || !!item.referenced} onClick={() => recycle([item.url])}>删除</button></footer></article>)}</div>
    {!loading && !matches.length && <p className="admin-empty">当前文件夹没有匹配的文件。</p>}
    <AdminPagination page={current} pageCount={pageCount} onPage={next => {setPage(next);setSelected([]);}} /></>;
}
