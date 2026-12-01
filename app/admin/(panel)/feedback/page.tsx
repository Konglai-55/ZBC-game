import Link from "next/link";
import { revalidatePath } from "next/cache";
import { requireAdminPage } from "@/lib/admin-auth";
import { answerComment, commentQuestions, listFeedback, listGames } from "@/lib/content-store";
import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { CommentManager } from "@/components/admin/comment-manager";
import { FeedbackManager } from "@/components/admin/feedback-manager";

const sections = [
  { key: "reports", label: "游戏报错" },
  { key: "links", label: "链接失效" },
  { key: "comments", label: "评论管理" },
] as const;

export default async function AdminFeedbackPage({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireAdminPage();
  const { tab } = await searchParams;
  const active = sections.find(item => item.key === tab)?.key ?? "reports";
  async function answer(data: FormData) {
    "use server";
    await requireAdminPage();
    await answerComment(String(data.get("id")), String(data.get("answer") || ""));
    revalidatePath("/admin/feedback");
  }
  const [feedback, games, comments] = await Promise.all([
    active === "comments" ? [] : listFeedback(),
    active === "comments" ? [] : listGames(),
    active === "comments" ? commentQuestions() : [],
  ]);
  return <div className="admin-page">
    <AdminPageHeader eyebrow="OPERATIONS / FEEDBACK" title="反馈处理" description="处理游戏报错、失效链接和玩家评论。" icon="message" />
    <nav className="admin-tabs" aria-label="反馈分类">{sections.map(({ key, label }) =>
      <Link key={key} aria-current={active === key ? "page" : undefined} href={`/admin/feedback?tab=${key}`}>{label}</Link>)}</nav>
    {active === "comments"
      ? <CommentManager comments={comments} answer={answer} />
      : <FeedbackManager key={active} initialFeedback={feedback.filter(item => active === "links" ? item.type === "link" : item.type !== "link")}
        games={games.map(game => ({ slug: game.communityId ?? game.slug, title: game.title }))} />}
  </div>;
}
