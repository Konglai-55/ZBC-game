import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { UploadManager } from "@/components/admin/upload-manager";
import { listUploadFolders } from "@/lib/content-store";

export default async function AdminUploadsPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const [folders, { folder }] = await Promise.all([listUploadFolders(), searchParams]);
  return <div className="admin-page">
    <AdminPageHeader eyebrow="ASSETS / UPLOADS" title="文件库" description="按游戏打开封面、二维码和附件，可将未引用素材移入回收站。" icon="hard-drive" />
    <UploadManager key={folder ?? "all"} folders={folders} initialFolder={folder} />
  </div>;
}
