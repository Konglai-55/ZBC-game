export type Platform =
  | "pc"
  | "switch"
  | "mobile"
  | "ps5"
  | "ps4"
  | "other";

export type GameBadge = "新游" | "更新" | "热门" | "精选";

export type DownloadSource = {
  id: "quark" | "baidu" | "xunlei" | "mobile";
  name: string;
  code?: string;
  url: string;
  shareUrl?: string;
  qrCode?: string;
  recommended?: boolean;
  enabled?: boolean;
};

export type Game = {
  slug: string;
  title: string;
  englishTitle: string;
  tagline: string;
  platform: Platform;
  category: string;
  genre: string;
  series?: string;
  updatedAt?: string;
  publishedAt?: string;
  downloadCount?: number;
  communityId?: string;
  uploadFolder?: string;
  size: string;
  updated: string;
  badge: GameBadge;
  score: number;
  views: number;
  featured?: boolean;
  pinned?: boolean;
  otome?: boolean;
  textLinks?: "all" | "mobile" | "off";
  cover?: string;
  videoUrl?: string;
  description: string[];
  requirements?: {
    minimum: string[];
    recommended: string[];
  };
  downloads: DownloadSource[];
  resourceIds?: string[];
};

export type GameDraft = { id: string; game: Game; savedAt: string };

export type ResourceGroup = "mod" | "tools" | "trainer" | "save";

export type ResourceItem = {
  id: string;
  referenceId?: string;
  group: ResourceGroup;
  category: string;
  name: string;
  description: string;
  content?: string[];
  iconUrl?: string;
  imageUrl?: string;
  version: string;
  size: string;
  updated: string;
  updatedAt?: string;
  fileUrl?: string;
  externalUrl?: string;
  downloads?: DownloadSource[];
  published: boolean;
};

export type GuideCategory = Platform;

export type GuideItem = {
  id: string;
  slug: string;
  category: GuideCategory;
  title: string;
  summary: string;
  content: string;
  updated: string;
  updatedAt?: string;
  published: boolean;
};

export type FeedbackRecord = {
  id: string;
  gameSlug: string;
  type: "update" | "broken" | "link";
  createdAt: string;
  status: "pending" | "processing" | "resolved";
  note?: string;
  message?: string;
  screenshot?: string;
  fingerprint?: string;
};

export type SiteSettings = {
  siteName: string;
  announcement: string;
  contactEmail: string;
  rightsEmail: string;
  blockedCommentWords?: string[];
  categoryIntroductions: Record<"pc" | "switch" | "mobile" | "ps5" | "ps4", string>;
};

export type LegalDocumentId = "about" | "infringement" | "copyright";

export type LegalDocumentItem = {
  id: LegalDocumentId;
  eyebrow: string;
  title: string;
  description: string;
  content: string;
  updated: string;
  published: boolean;
};

export type UploadRecord = {
  name: string;
  url: string;
  size: number;
  updatedAt: string;
  referenced?: boolean;
  kind: "image" | "video" | "archive" | "document";
};

export type PlatformMeta = {
  key: Platform;
  label: string;
  shortLabel: string;
  description: string;
  filters: string[];
};
