import { discoveryPage, searchGamesFrom } from "@/lib/catalog";
import { listGames } from "@/lib/content-store";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = searchParams.get("q") ?? "";
  const platform = searchParams.get("platform");
  const games = await listGames();
  if (searchParams.has("discovery")) return Response.json(discoveryPage(games,platform || "pc",searchParams.get("sort") || "latest",Number(searchParams.get("page")),Number(searchParams.get("seed"))), { headers: { "Cache-Control": "public, max-age=30" } });
  const matches = searchGamesFrom(games, query);
  const results = matches.filter((game) => !platform || game.platform === platform);
  const publicResults = results.map(({ downloads: _downloads, resourceIds: _resourceIds, ...game }) => game);
  return Response.json(
    { data: publicResults, total: publicResults.length, available: games.length },
    { headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } },
  );
}
