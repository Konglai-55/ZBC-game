"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { adminPage } from "@/lib/pagination";
import { AdminPagination } from "./admin-pagination";

type Row = { id: string; game: string; nickname: string; message: string; answer?: string; createdAt: string };

export function CommentManager({ comments, answer }: { comments: Row[]; answer: (data: FormData) => Promise<void> }) {
  const router = useRouter();
  const [page, setPage] = useState(1);
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState("");
  const filtered = comments.filter(item => [item.game, item.message, item.nickname].some(value => value.toLowerCase().includes(query.trim().toLowerCase())));
  const { items, current, pageCount } = adminPage(filtered, page);
  async function remove(ids: string[]) {
    if (!ids.length || !confirm(`删除 ${ids.length} 条评论？`)) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/feedback/comments", {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ids }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "删除失败");
      setSelected([]);
      setStatus(`已删除 ${result.count} 条评论`);
      router.refresh();
    } catch (error) { setStatus((error as Error).message); }
    finally { setBusy(false); }
  }
  return <>
    <div className="admin-toolbar">
      <input type="search" aria-label="搜索评论" placeholder="搜索游戏、昵称或评论" value={query}
        onChange={event => { setQuery(event.target.value); setPage(1); setSelected([]); }} />
      <Link href="/admin/settings">管理评论屏蔽词</Link>
      <button type="button" disabled={busy || !selected.length} onClick={() => remove(selected)}>批量删除（{selected.length}）</button>
    </div>
    {status && <p role="status">{status}</p>}
    <div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th><input type="checkbox" aria-label="选择本页评论"
        checked={items.length > 0 && items.every(item => selected.includes(item.id))}
        onChange={event => setSelected(event.target.checked ? items.map(item => item.id) : [])} /></th><th>游戏 / 昵称</th><th>评论</th><th>操作</th></tr></thead>
      <tbody>{items.map(item => <tr key={item.id}>
        <td><input type="checkbox" aria-label={`选择 ${item.nickname} 的评论`} checked={selected.includes(item.id)}
          onChange={event => setSelected(event.target.checked ? [...selected,item.id] : selected.filter(id => id !== item.id))} /></td>
        <td>{item.game}<small>{item.nickname}</small><small>{item.createdAt.slice(0, 10)}</small></td>
        <td>{item.message}<details><summary>{item.answer ? "修改置顶答复" : "添加置顶答复"}</summary>
          <form className="discussion-form" action={answer}>
            <input type="hidden" name="id" value={item.id} />
            <textarea name="answer" aria-label="置顶答复" defaultValue={item.answer} maxLength={1200} />
            <button type="submit">保存答复</button>
          </form>
        </details></td>
        <td><button type="button" disabled={busy} onClick={() => remove([item.id])}>删除</button></td>
      </tr>)}</tbody>
    </table>{!items.length && <p className="admin-empty">暂无符合条件的评论。</p>}</div>
    <AdminPagination page={current} pageCount={pageCount} onPage={next => { setPage(next); setSelected([]); }} />
  </>;
}
