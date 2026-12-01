import { requireAdminApi } from "@/lib/admin-auth";
import { errorMessage, parseGame } from "@/lib/admin-validation";
import { createGame, listGames, listResources } from "@/lib/content-store";
import { resourceReferenceId } from "@/lib/data";

export async function GET(request: Request) {
  const unauthorized = await requireAdminApi(request);
  if (unauthorized) return unauthorized;
  if (new URL(request.url).searchParams.has("related")) {
    const resources = await listResources();
    return Response.json({ data: resources.filter(item => item.group !== "tools")
      .map(({ id, name, group, version, published, ...item }) => ({
        id, name, group, version, published, referenceId: resourceReferenceId({ id, ...item }),
      })) });
  }
  return Response.json({ data: await listGames() });
}

export async function POST(request: Request) {
  const unauthorized = await requireAdminApi(request);
  if (unauthorized) return unauthorized;
  try {
    const body = await request.json();
    const draftId = typeof body?.draftId === "string" ? body.draftId : undefined;
    return Response.json({ data: await createGame(parseGame(body), draftId) }, { status: 201 });
  } catch (error) {
    return Response.json({ error: errorMessage(error) }, { status: 400 });
  }
}

