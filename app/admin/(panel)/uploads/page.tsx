import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { UploadFolders, UploadManager } from "@/components/admin/upload-manager";
import { listUploadFolders, unfiledUploadFolder } from "@/lib/content-store";

export default async function AdminUploadsPage({ searchParams }: { searchParams: Promise<{ folder?: string }> }) {
  const [games, { folder }] = await Promise.all([listUploadFolders(), searchParams]);
  const folders = [{ id: "shared", name: "公共文件" }, { id: unfiledUploadFolder, name: "未归档及其他文件" }, ...games.filter(game => game.id !== "shared")];
  const selected = folders.find(item => item.id === folder);
  return <div className="admin-page">
    <AdminPageHeader eyebrow="ASSETS / UPLOADS" title="文件库" description="按游戏打开封面、二维码和附件，可将未引用素材移入回收站。" icon="hard-drive" />
    {selected ? <UploadManager key={selected.id} folder={selected.id} name={selected.name} canUpload={selected.id !== unfiledUploadFolder} />
      : <UploadFolders folders={folders} />}
  </div>;
}
