import { requireAdminApi } from "@/lib/admin-auth";
import { errorMessage } from "@/lib/admin-validation";
import { removeComments } from "@/lib/content-store";

export async function DELETE(request: Request) {
  const denied = await requireAdminApi(request);
  if (denied) return denied;
  try {
    const { ids } = await request.json();
    if (!Array.isArray(ids) || ids.some(id => typeof id !== "string" || id.length > 80)) throw new Error("评论标识无效");
    return Response.json({ count: await removeComments(ids) });
  } catch (error) { return Response.json({ error: errorMessage(error) }, { status: 400 }); }
}
