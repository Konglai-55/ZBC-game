import { signedObjectUrl } from "@/lib/object-storage";
import { coverThumbnailKey, coverThumbnailWidths, isThumbnailSource } from "@/lib/media-url";

export async function GET(request: Request, context: { params: Promise<{ key: string[] }> }) {
  const denied = () => new Response(null, { status: 403, headers: { "Cache-Control":"private, no-store" } });
  if (request.headers.get("sec-fetch-site") === "cross-site") return denied();
  const referer = request.headers.get("referer");
  if (referer) {
    try {
      const host = new URL(referer).host;
      if (host !== request.headers.get("host") && !["zbcyx.com","www.zbcyx.com","zbcyx.net","www.zbcyx.net"].includes(host)) return denied();
    } catch { return denied(); }
  }
  const { key } = await context.params;
  const filename = key.at(-1) ?? "";
  const video = key[0] === "uploads" && /\.mp4$/i.test(filename);
  if (!["uploads","covers","brand"].includes(key[0]) || key.length < 2 || key.length > 5 ||
    key.some(part => !part || part.startsWith(".") || /[\\/\x00-\x1f]/.test(part)) ||
    (!video && !/\.(jpe?g|png|gif|webp|svg)$/i.test(filename))) return new Response(null, { status: 404 });
  const objectKey = key.join("/");
  const requestedWidth = new URL(request.url).searchParams.get("w");
  const width = coverThumbnailWidths.find(value => String(value) === requestedWidth);
  const target = width && isThumbnailSource(objectKey) ? coverThumbnailKey(objectKey, width) : objectKey;
  const url = await signedObjectUrl(target, 3600);
  // Cached redirects must expire before their signed destinations.
  return new Response(null, { status: 307, headers: { Location:url,"Cache-Control":video ? "private, max-age=240" : "private, max-age=1800",Vary:"Sec-Fetch-Site, Referer","Referrer-Policy":"no-referrer" } });
}
