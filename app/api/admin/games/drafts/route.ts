import { requireAdminApi } from "@/lib/admin-auth";
import { errorMessage, parseGame } from "@/lib/admin-validation";
import { saveGameDraft } from "@/lib/content-store";

export async function POST(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;
  try {
    const { id, game } = await request.json();
    if (id !== undefined && (typeof id !== "string" || !/^[\da-f-]{36}$/i.test(id))) throw new Error("草稿标识无效");
    return Response.json({ data: await saveGameDraft(parseGame(game, true), id) });
  } catch (error) { return Response.json({ error: errorMessage(error) }, { status: 400 }); }
}
