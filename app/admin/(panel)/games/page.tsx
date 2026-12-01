import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { GameManager } from "@/components/admin/game-manager";
import { listGameDrafts, listGames } from "@/lib/content-store";
import { summary } from "@/lib/catalog";
import { Icon } from "@/components/icon";

export default async function AdminGamesPage({ searchParams }: { searchParams: Promise<{ new?: string; draft?: string }> }) {
  const { new: newParam, draft } = await searchParams;
  const [games, drafts] = await Promise.all([listGames(), draft ? listGameDrafts() : []]);
  const selectedDraft = drafts.find(item => item.id === draft);
  return <div className="admin-page"><AdminPageHeader eyebrow="CONTENT / GAMES" title="游戏管理" description="编辑游戏资料、封面、网盘线路和关联资源。" icon="gamepad" actions={<span className="admin-header-hint"><Icon name="shield" size={15} />保存后立即同步前台</span>} />
    {draft && !selectedDraft && <p role="alert">这份草稿已发布或已移除。</p>}
    <GameManager key={selectedDraft?.id ?? newParam ?? "list"} initialGames={games.map(summary)} initialDraft={selectedDraft} initialCreate={newParam === "1"} /></div>;
}
