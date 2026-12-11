import "server-only";

import { GetObjectCommand, DeleteObjectCommand, HeadObjectCommand, ListObjectsV2Command, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { objectStorageSourceConfig } from "@/lib/object-storage-config";

let client: S3Client | undefined;

function storageClient() {
  if (client) return client;
  const config = objectStorageSourceConfig;
  if (!config.accessKeyId || !config.secretAccessKey) {
    throw new Error("对象存储凭据未配置");
  }
  client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    forcePathStyle: true,
    credentials: { accessKeyId: config.accessKeyId, secretAccessKey: config.secretAccessKey },
  });
  return client;
}

function encodeObjectKey(key: string) {
  return key.split("/").map(encodeURIComponent).join("/");
}

export function objectPublicUrl(key: string) {
  return `/media/${encodeObjectKey(key.replace(/^\/+/, ""))}`;
}

export async function signedObjectUrl(key: string, expiresIn = 600) {
  return getSignedUrl(storageClient(), new GetObjectCommand({
    Bucket: objectStorageSourceConfig.bucket, Key: key,
  }), { expiresIn });
}

export async function putObject(key: string, body: Uint8Array, contentType: string) {
  const config = objectStorageSourceConfig;
  await storageClient().send(new PutObjectCommand({
    Bucket: config.bucket,
    Key: key,
    Body: body,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable",
  }));
  uploadListing = undefined;
  return objectPublicUrl(key);
}

export async function deleteObject(key: string) {
  const config = objectStorageSourceConfig;
  await storageClient().send(new DeleteObjectCommand({ Bucket: config.bucket, Key: key }));
  uploadListing = undefined;
}

export type StoredObject = { key: string; size: number; updatedAt: string };

export async function statObject(key: string): Promise<StoredObject | undefined> {
  try {
    const result = await storageClient().send(new HeadObjectCommand({
      Bucket: objectStorageSourceConfig.bucket, Key: key,
    }), { abortSignal: AbortSignal.timeout(4_000) });
    return { key, size: result.ContentLength ?? 0, updatedAt: (result.LastModified ?? new Date(0)).toISOString() };
  } catch (error) {
    if ((error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode === 404) return;
    throw error;
  }
}

let uploadListing: { until: number; pending: Promise<StoredObject[]> } | undefined;

export function listObjects(prefix: string) {
  if (prefix !== "uploads/") return fetchObjects(prefix);
  if (uploadListing && uploadListing.until > Date.now()) return uploadListing.pending;
  const pending = fetchObjects(prefix).catch(error => {
    if (uploadListing?.pending === pending) uploadListing = undefined;
    throw error;
  });
  uploadListing = { until: Date.now() + 30_000, pending };
  return pending;
}

async function fetchObjects(prefix: string): Promise<StoredObject[]> {
  const config = objectStorageSourceConfig;
  const objects: StoredObject[] = [];
  let continuationToken: string | undefined;
  const abortSignal = AbortSignal.timeout(8_000);
  do {
    const page = await storageClient().send(new ListObjectsV2Command({
      Bucket: config.bucket,
      Prefix: prefix,
      ContinuationToken: continuationToken,
    }), { abortSignal });
    for (const item of page.Contents || []) {
      if (!item.Key || item.Key.endsWith("/")) continue;
      objects.push({ key: item.Key, size: item.Size || 0, updatedAt: (item.LastModified || new Date(0)).toISOString() });
    }
    continuationToken = page.IsTruncated ? page.NextContinuationToken : undefined;
  } while (continuationToken);
  return objects;
}
