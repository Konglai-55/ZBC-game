import Link from "next/link";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { GamePagination } from "@/components/game-pagination";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { PurgeFile } from "@/components/admin/purge-file";
import { DiscardGame } from "@/components/admin/discard-game";
import { requireAdminPage } from "@/lib/admin-auth";
import { deleteResource, discardArchivedGame, listGameDrafts, listResources, listTrash, recentAudit, removeGameDraft, restoreItem } from "@/lib/content-store";
import { adminPage } from "@/lib/pagination";

const labels: Record<string,string> = { "games.json":"游戏","guides.json":"教程","resources.json":"资源","feedback.json":"反馈","settings.json":"设置","legal-documents.json":"站点文书", uploads:"文件",comments:"评论",auth:"登录",system:"系统" };
const date = (value: string) => new Date(value).toLocaleString("zh-CN", { timeZone:"Asia/Shanghai" });
const sections = [
  { key:"drafts", label:"草稿箱" }, { key:"trash", label:"回收站" }, { key:"logs", label:"操作日志" },
] as const;
const logs = [
  { key:"games", label:"游戏上传操作日志" }, { key:"system", label:"系统异常问题提示日志" }, { key:"other", label:"其他操作" },
] as const;

export default async function MaintenancePage({ searchParams }: { searchParams: Promise<{ tab?: string; log?: string; page?: string }> }) {
  await requireAdminPage();
  const query = await searchParams;
  const tab = sections.find(item => item.key === query.tab)?.key ?? "drafts";
  const log = logs.find(item => item.key === query.log)?.key ?? "games";
  const page = Number(query.page ?? "1");
  const [drafts, resources, trash, audit] = await Promise.all([
    tab === "drafts" ? listGameDrafts() : [], tab === "drafts" ? listResources() : [],
    tab === "trash" ? listTrash() : [], tab === "logs" ? recentAudit() : [],
  ]);
  const draftPage = adminPage([
    ...drafts.map(draft => ({ type: "game", id: draft.id, name: draft.game.title || draft.game.slug || "未命名游戏", saved: draft.savedAt, editor: "/admin/games" })),
    ...resources.filter(item => !item.published).map(item => ({ type: "resource", id: item.id, name: item.name || "未命名资源", saved: item.updatedAt || item.updated, editor: "/admin/resources" })),
  ].sort((a, b) => b.saved.localeCompare(a.saved)), page);
  const trashPage = adminPage(trash, page);
  const auditPage = adminPage(audit.filter(item => {
    const isGame = item.source === "games.json" || (item.source === "uploads" && item.action === "上传");
    const isSystem = item.source === "system" || (item.source === "auth" && item.action !== "登录成功" && item.action !== "启用动态验证");
    return log === "games" ? isGame : log === "system" ? isSystem : !isGame && !isSystem;
  }), page);
  const activePage = tab === "drafts" ? draftPage : tab === "trash" ? trashPage : auditPage;

  async function restore(data: FormData) {
    "use server";
    await requireAdminPage();
    await restoreItem(String(data.get("source")),String(data.get("id")));
    revalidatePath("/admin/history");
  }

  async function deleteDraft(data: FormData) {
    "use server";
    await requireAdminPage();
    const id = String(data.get("id"));
    if (data.get("type") === "resource") {
      await deleteResource(id, true);
    } else await removeGameDraft(id);
    revalidatePath("/admin/history");
    redirect("/admin/history?tab=drafts");
  }

  async function discardGame(data: FormData) {
    "use server";
    await requireAdminPage();
    await discardArchivedGame(String(data.get("slug")));
    revalidatePath("/admin/history");
  }

  return <main className="admin-page">
    <AdminPageHeader eyebrow="OPERATIONS" title="草稿箱、回收站与操作日志" description="继续编辑草稿，恢复已移除内容，查看维护记录。" icon="book" />
    <nav className="admin-tabs" aria-label="维护工具">{sections.map(({key,label}) => <Link key={key} href={`/admin/history?tab=${key}`} aria-current={key === tab ? "page" : undefined}>{label}</Link>)}</nav>
    {tab === "drafts" && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>草稿</th><th>保存时间</th><th>操作</th></tr></thead><tbody>
      {draftPage.items.map(draft => <tr key={draft.type + draft.id}><td>{draft.type === "game" ? "游戏" : "资源"} · {draft.name}</td><td>{draft.saved ? date(draft.saved) : "—"}</td>
      <td><div className="admin-row-actions"><Link href={`${draft.editor}?draft=${encodeURIComponent(draft.id)}`}>继续编辑</Link>
        <form action={deleteDraft}><input type="hidden" name="type" value={draft.type}/><input type="hidden" name="id" value={draft.id}/><button type="submit">移除草稿</button></form></div></td></tr>)}
    </tbody></table></div>}
    {tab === "trash" && <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>内容</th><th>移入时间</th><th>操作人</th><th>操作</th></tr></thead><tbody>
      {trashPage.items.map(item => <tr key={item.source+item.id}><td>{labels[item.source]} · {item.title}</td><td>{date(item.at)}</td><td>{item.actor}</td>
      <td><div className="admin-row-actions"><form action={restore}><input type="hidden" name="source" value={item.source}/><input type="hidden" name="id" value={item.id}/><button>恢复</button></form>
        {item.source === "uploads" && <PurgeFile url={item.id} />}
        {item.source === "games.json" && <><Link href={`/admin/uploads?folder=${encodeURIComponent(item.folder ?? item.id)}`}>关联文件</Link>
          <DiscardGame slug={item.id} action={discardGame} /></>}</div></td></tr>)}
    </tbody></table></div>}
    {tab === "logs" && <>
      <nav className="admin-tabs" aria-label="日志类别">{logs.map(({key,label}) => <Link key={key} href={`/admin/history?tab=logs&log=${key}`} aria-current={key === log ? "page" : undefined}>{label}</Link>)}</nav>
      <div className="admin-table-wrap"><table className="admin-table"><thead><tr><th>时间 / 账号</th><th>操作</th><th>对象</th><th>变更字段</th></tr></thead><tbody>
        {auditPage.items.map((item,i) => <tr key={i}><td>{date(item.at)} · {item.actor}</td><td>{item.action}</td><td>{labels[item.source] ?? item.source} · {item.target}</td><td>{item.fields.join("、")}</td></tr>)}
      </tbody></table></div>
    </>}
    {!activePage.items.length && <p className="admin-empty">暂无记录</p>}
    <GamePagination currentPage={activePage.current} pageCount={activePage.pageCount} ariaLabel="维护记录分页" hrefForPage={next => `/admin/history?tab=${tab}&log=${log}&page=${next}`} />
  </main>;
}
