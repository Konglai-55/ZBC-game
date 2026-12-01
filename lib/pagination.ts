export function getVisiblePages(currentPage: number, pageCount: number) {
  const count = Math.min(10, pageCount);
  const start = Math.max(1, Math.min(currentPage - 4, pageCount - count + 1));
  return Array.from({ length: count }, (_, index) => start + index);
}

export const adminPageSize = 20;

export function adminPage<T>(items: T[], page: number) {
  const pageCount = Math.max(1, Math.ceil(items.length / adminPageSize));
  const current = Math.min(Math.max(1, Number.isSafeInteger(page) ? page : 1), pageCount);
  return { items: items.slice((current - 1) * adminPageSize, current * adminPageSize), current, pageCount };
}
