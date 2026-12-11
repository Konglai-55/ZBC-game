import sharp from "sharp";

export function renderCoverThumbnail(source: Uint8Array, width: number) {
  return sharp(source, { limitInputPixels: 40_000_000 })
    .autoOrient()
    .resize({ width })
    .webp({ quality: 80 })
    .toBuffer();
}
