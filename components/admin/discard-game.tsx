"use client";

export function DiscardGame({ slug, action }: { slug: string; action: (data: FormData) => Promise<void> }) {
  return <form action={action} onSubmit={event => {
    if (!confirm("彻底移除这条游戏记录？之后可在文件库清理未引用素材。")) event.preventDefault();
  }}>
    <input type="hidden" name="slug" value={slug} />
    <button type="submit" className="is-danger">彻底移除记录</button>
  </form>;
}
