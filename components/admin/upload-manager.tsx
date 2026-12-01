"use client";

import { useEffect, useState } from "react";
import { mediaUrl } from "@/lib/media-url";
import { adminPage } from "@/lib/pagination";
import { AdminPagination } from "./admin-pagination";
import type { UploadRecord } from "@/lib/types";

export function UploadManager({ folders, initialFolder = "" }: { folders: { id: string; name: string }[]; initialFolder?: string }) {
  const [items,setItems] = useState<UploadRecord[]>([]);
  const [folder,setFolder] = useState(initialFolder);
  const [loading,setLoading] = useState(true);
  const [loadNotice,setLoadNotice] = useState("");
  const [reload,setReload] = useState(0);
  useEffect(() => {
    const request = new AbortController();
    fetch("/api/admin/uploads", { signal: request.signal }).then(async response => {
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "文件库加载失败。");
      if (!request.signal.aborted) { setItems(result.data); setLoadNotice(result.warning || ""); }
    }).catch(error => {
      if (!request.signal.aborted) setLoadNotice(error.message || "文件库加载失败。");
    }).finally(() => { if (!request.signal.aborted) setLoading(false); });
    return () => request.abort();
  }, [reload]);
  const [term,setTerm] = useState("");
  const [unused,setUnused] = useState(false);
  const [page,setPage] = useState(1);
  const [selected,setSelected] = useState<string[]>([]);
  const [owner,setOwner] = useState(initialFolder);
  const [purpose,setPurpose] = useState("file");
  const [busy,setBusy] = useState(false);
  const [notice,setNotice] = useState("");
  const names = new Map(folders.map(item => [item.id, item.name]));
  for (const item of items) if (item.name.includes("/")) {
    const prefix = item.name.split("/")[0];
    if (!names.has(prefix)) names.set(prefix, prefix);
  }
  if (folder && !names.has(folder)) names.set(folder, folder);
  const inFolder = items.filter(item => !folder || item.name.startsWith(folder + "/"));
  const matches = inFolder.filter(item => (!unused || (item.kind === "image" && !item.referenced))
    && item.name.toLowerCase().includes(term.trim().toLowerCase()));
  const { items: visible, current, pageCount } = adminPage(matches, page);
  const unlinked = inFolder.filter(item => !item.referenced);
  async function recycle(urls: string[]) {
    if (!urls.length || !confirm(`将 ${urls.length} 个未引用文件移入回收站？`)) return;
    setBusy(true);
    try {
      for (let i = 0; i < urls.length; i += 200) {
        const batch = urls.slice(i, i + 200);
        const response = await fetch("/api/admin/uploads", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ urls: batch }) });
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
      data.set("file",file); data.set("owner",owner.trim() || "shared"); data.set("purpose",purpose);
      const response = await fetch("/api/admin/uploads", { method: "POST", body:data });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error);
      setItems(all => [result.data,...all.filter(item => item.url !== result.data.url)]);
      setNotice("上传完成"); setPage(1);
    } catch(error) { setNotice((error as Error).message); } finally { setBusy(false); }
  }
  return <>
    <div className="admin-toolbar">
      <label>游戏文件夹 <select value={folder} onChange={event => {
        setFolder(event.target.value); setOwner(event.target.value); setPage(1); setSelected([]);
      }}>
        <option value="">全部文件夹</option>
        {[...names].map(([id,name]) => <option key={id} value={id}>{name}</option>)}
      </select></label>
      {folder && <button type="button" disabled={loading || busy || !unlinked.length} onClick={() => recycle(unlinked.map(item => item.url))}>清理文件夹内未引用素材（{unlinked.length}）</button>}
    </div>
    {loading && <p role="status">正在读取文件清单…</p>}
    {loadNotice && <p role="alert">{loadNotice} <button type="button" disabled={loading} onClick={() => { setLoading(true); setReload(value => value + 1); }}>重试</button></p>}
    <div className="admin-toolbar"><label>归档标识 <input value={owner} onChange={e => setOwner(e.target.value)} placeholder="游戏 slug，留空归入 shared" /></label>
    <select aria-label="文件用途" value={purpose} onChange={e => setPurpose(e.target.value)}>{Object.entries({ file:"通用附件",cover:"主图",baidu:"百度",quark:"夸克",mobile:"移动",xunlei:"迅雷" }).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select>
    <label className="admin-file-button">上传文件<input disabled={busy || loading} type="file" onChange={e => upload(e.target.files?.[0])} /></label></div>
    <div className="admin-toolbar"><input aria-label="搜索文件" type="search" placeholder="搜索文件名、游戏标识或用途" value={term} onChange={e => { setTerm(e.target.value);setPage(1);setSelected([]); }} />
    <label><input type="checkbox" checked={unused} onChange={e => {setUnused(e.target.checked);setPage(1);setSelected([]);}} /> 仅未被引用图片</label><span>{matches.length} 个文件</span>
    <button onClick={() => setSelected(visible.filter(item => !item.referenced).map(item => item.url))}>选择本页未引用文件</button>
    <button disabled={!selected.length || busy} onClick={() => recycle(selected)}>移入回收站（{selected.length}）</button></div>
    <p role="status">{notice}</p><div className="admin-file-grid">{visible.map(item => <article className="admin-file-card" key={item.url}>
      {item.kind === "image" && <img src={item.url.startsWith("/uploads/") ? item.url : mediaUrl(item.url)} alt="" loading="lazy" width={240} height={110} style={{ objectFit:"contain" }} />}
      <div><label><input type="checkbox" disabled={!!item.referenced || busy} checked={selected.includes(item.url)} onChange={e => setSelected(e.target.checked ? [...selected,item.url] : selected.filter(url => url !== item.url))} />{item.name}</label>
      <small>{item.referenced ? "已引用" : "未引用"} · {Math.ceil(item.size/1024)} KB</small></div><footer><a href={item.kind === "image" && !item.url.startsWith("/uploads/") ? mediaUrl(item.url) : item.url} target="_blank" rel="noreferrer">预览 / 下载</a>
      <button disabled={busy || !!item.referenced} onClick={() => recycle([item.url])}>删除</button></footer></article>)}</div>
    {!loading && !matches.length && <p className="admin-empty">当前文件夹没有匹配的文件。</p>}
    <AdminPagination page={current} pageCount={pageCount} onPage={next => {setPage(next);setSelected([]);}} /></>;
}
