import type { DownloadSource } from "@/lib/types";

export const shareUrlMaxLength = 8192;
export const downloadCodeMaxLength = 240;

export function isDownloadShareUrl(value: string) {
  if (value.length > shareUrlMaxLength || !/^https?:\/\/\S+$/i.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
}

export function isDownloadAvailable(source: DownloadSource) {
  return source.enabled !== false && Boolean(source.qrCode || source.shareUrl);
}
