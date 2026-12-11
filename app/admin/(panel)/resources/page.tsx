import { AdminPageHeader } from "@/components/admin/admin-page-header";
import { ResourceManager } from "@/components/admin/resource-manager";
import { listResources } from "@/lib/content-store";
import { resourceListItem } from "@/lib/catalog";
import { Icon } from "@/components/icon";

export default async function AdminResourcesPage({ searchParams }: { searchParams: Promise<{ new?: string; draft?: string }> }) {
  const [{ new: newParam, draft }, resources] = await Promise.all([searchParams, listResources()]);
  const selectedDraft = draft ? resources.find(item => item.id === draft && !item.published) : undefined;
  return <div className="admin-page"><AdminPageHeader eyebrow="CONTENT / RESOURCES" title="资源管理" description="维护 MOD、修改器、软件工具、补丁与常规附件。" icon="wrench" actions={<span className="admin-header-hint"><Icon name="hard-drive" size={15} />本机附件上限 128 MB</span>} />
    {draft && !selectedDraft && <p role="alert">这份资源草稿已发布或已移除。</p>}
    <ResourceManager key={draft ?? newParam ?? "list"} initialResources={resources.map(resourceListItem)} initialCreate={newParam === "1"} initialDraft={selectedDraft} /></div>;
}
