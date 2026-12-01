import { getVisiblePages } from "@/lib/pagination";

export function AdminPagination({ page, pageCount, onPage }: { page: number; pageCount: number; onPage: (nextPage: number) => void }) {
  if (pageCount <= 1) return null;
  return <nav className="admin-toolbar admin-pagination" aria-label="管理列表分页">
    <button type="button" disabled={page <= 1} onClick={() => onPage(page - 1)}>上一页</button>
    {getVisiblePages(page, pageCount).map((number) => <button type="button" key={number}
      aria-current={number === page ? "page" : undefined} onClick={() => onPage(number)}>{number}</button>)}
    <button type="button" disabled={page >= pageCount} onClick={() => onPage(page + 1)}>下一页</button>
  </nav>;
}
