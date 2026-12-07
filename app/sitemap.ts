import type { MetadataRoute } from "next";
import { listGames, listGuides, listLegalDocuments, listResources } from "@/lib/content-store";
import { platformMeta } from "@/lib/data";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [games, guides, documents, resources] = await Promise.all([
    listGames(), listGuides(), listLegalDocuments(), listResources(),
  ]);
  const paths = [
    "/", "/resources", "/help",
    ...platformMeta.map(({ key }) => `/category/${key}`),
    ...games.map(({ slug }) => `/games/${encodeURIComponent(slug)}`),
    ...guides.filter(({ published }) => published).map(({ category, slug }) => `/help/${category}/${encodeURIComponent(slug)}`),
    ...documents.filter(({ published }) => published).map(({ id }) => `/${id}`),
    ...resources.filter(({ published }) => published).map(({ id }) => `/resources/${encodeURIComponent(id)}`),
  ];
  return [...new Set(paths)].map(path => ({ url: `https://zbcyx.com${path}` }));
}
