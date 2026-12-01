export const gameVideoLimitMb = 32;

export function gameVideoSource(value: string) {
  if (/^\/media\/uploads\/[a-z0-9-]+\/[a-z0-9.-]+\.mp4$/i.test(value)) {
    return { src: value };
  }

  let url: URL;
  try { url = new URL(value); }
  catch { return undefined; }
  if (url.protocol !== "https:" || url.username || url.password) return undefined;
  if (/\.mp4$/i.test(url.pathname)) return { src: url.href };

  if (!["bilibili.com", "www.bilibili.com", "m.bilibili.com"].includes(url.host)) return undefined;
  const id = /^\/video\/(BV[a-zA-Z0-9]{10}|av\d+)\/?$/.exec(url.pathname)?.[1];
  if (!id) return undefined;
  const params = new URLSearchParams({ autoplay: "0" });
  if (id.startsWith("BV")) params.set("bvid", id);
  else params.set("aid", id.slice(2));
  const part = url.searchParams.get("p");
  if (part && /^\d{1,5}$/.test(part)) params.set("p", part);
  return { src: `https://player.bilibili.com/player.html?${params}`, original: url.href };
}
