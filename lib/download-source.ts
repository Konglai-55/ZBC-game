import type { DownloadSource } from "@/lib/types";

export const shareUrlMaxLength = 8192;
export const downloadCodeMaxLength = 240;

export function isDownloadAvailable(source: DownloadSource) {
  return source.enabled !== false && Boolean(source.qrCode || source.shareUrl);
}
