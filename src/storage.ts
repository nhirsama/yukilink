import { stripImageMetadata } from './metadata.ts';
import type {
  DirectoryListing,
  Env,
  FileEntry,
  FolderEntry,
  R2Bucket,
} from './types.ts';

export const FOLDER_KEEP_FILENAME = '.keep';

const IMAGE_EXTENSIONS = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.avif',
  '.bmp',
  '.ico',
]);

const MIME_BY_EXTENSION: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.avif': 'image/avif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.pdf': 'application/pdf',
  '.txt': 'text/plain; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.zip': 'application/zip',
  '.tar': 'application/x-tar',
  '.gz': 'application/gzip',
  '.7z': 'application/x-7z-compressed',
  '.mp4': 'video/mp4',
  '.webm': 'video/webm',
  '.mp3': 'audio/mpeg',
  '.wav': 'audio/wav',
  '.ogg': 'audio/ogg',
};

export function getBaseUrl(env: Env): string {
  return (env.PUBLIC_BASE_URL || '').trim().replace(/\/+$/, '');
}

export function normalizeFolderPrefix(rawPrefix?: string | null): string {
  if (!rawPrefix) return '';
  const trimmed = rawPrefix.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) return '';

  const segments = trimmed.split('/');
  const cleanSegments: string[] = [];
  for (const seg of segments) {
    const s = seg.trim();
    if (!s) continue;
    if (s === '.' || s === '..') {
      throw new Error('路径不能包含 "." 或 ".."');
    }
    if (/[\x00-\x1f\\]/.test(s)) {
      throw new Error('路径包含非法字符');
    }
    cleanSegments.push(s);
  }

  return cleanSegments.length > 0 ? `${cleanSegments.join('/')}/` : '';
}

export function normalizeObjectKey(rawKey: string): string {
  const trimmed = rawKey.trim().replace(/^\/+|\/+$/g, '');
  if (!trimmed) {
    throw new Error('文件路径不能为空');
  }

  const segments = trimmed.split('/');
  const cleanSegments: string[] = [];
  for (const seg of segments) {
    const s = seg.trim();
    if (!s) {
      throw new Error('路径不能包含空目录段');
    }
    if (s === '.' || s === '..') {
      throw new Error('路径不能包含 "." 或 ".."');
    }
    if (/[\x00-\x1f\\]/.test(s)) {
      throw new Error('路径包含非法字符');
    }
    cleanSegments.push(s);
  }

  const key = cleanSegments.join('/');
  if (key.endsWith(`/${FOLDER_KEEP_FILENAME}`) || key === FOLDER_KEEP_FILENAME) {
    throw new Error('该名称为系统保留路径');
  }
  return key;
}

export function buildPublicUrl(baseUrl: string, key: string): string {
  const encodedPath = key
    .split('/')
    .map((segment) => encodeURIComponent(segment))
    .join('/');

  const trimmedBase = baseUrl.trim().replace(/\/+$/, '');
  if (!trimmedBase) {
    return `/api/raw?key=${encodeURIComponent(key)}`;
  }
  return `${trimmedBase}/${encodedPath}`;
}

/**
 * Lists only immediate child folders at a specific directory level using `delimiter: '/'`.
 */
export async function listSubfoldersAtLevel(
  bucket: R2Bucket,
  rawPrefix?: string | null
): Promise<{ prefix: string; folders: FolderEntry[] }> {
  const prefix = normalizeFolderPrefix(rawPrefix);
  const listed = await bucket.list({
    prefix,
    delimiter: '/',
    limit: 1000,
  });

  const folders: FolderEntry[] = (listed.delimitedPrefixes || [])
    .map((folderPrefix) => {
      const relative = folderPrefix.slice(prefix.length).replace(/\/+$/, '');
      return {
        name: relative,
        prefix: folderPrefix,
      };
    })
    .filter((f) => Boolean(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

  return { prefix, folders };
}

export async function listDirectory(
  bucket: R2Bucket,
  env: Env,
  rawPrefix?: string | null,
  cursor?: string
): Promise<DirectoryListing> {
  const prefix = normalizeFolderPrefix(rawPrefix);
  const baseUrl = getBaseUrl(env);
  const listed = await bucket.list({
    prefix,
    delimiter: '/',
    include: ['httpMetadata', 'customMetadata'],
    cursor,
    limit: 500,
  });

  const folders: FolderEntry[] = (listed.delimitedPrefixes || [])
    .map((folderPrefix) => {
      const relative = folderPrefix.slice(prefix.length).replace(/\/+$/, '');
      return {
        name: relative,
        prefix: folderPrefix,
      };
    })
    .filter((f) => Boolean(f.name))
    .sort((a, b) => a.name.localeCompare(b.name, 'zh-CN'));

  const files: FileEntry[] = [];
  for (const obj of listed.objects) {
    if (obj.key === prefix || obj.key.endsWith('/')) continue;
    const name = obj.key.slice(prefix.length);
    if (!name || name === FOLDER_KEEP_FILENAME || name.includes('/')) continue;

    const ext = getLowerExtension(name);
    const contentType =
      obj.httpMetadata?.contentType || MIME_BY_EXTENSION[ext] || 'application/octet-stream';
    const isImage =
      contentType.startsWith('image/') || IMAGE_EXTENSIONS.has(ext);

    files.push({
      key: obj.key,
      name,
      size: obj.size,
      uploaded: obj.uploaded instanceof Date ? obj.uploaded.toISOString() : new Date(obj.uploaded).toISOString(),
      contentType,
      url: buildPublicUrl(baseUrl, obj.key),
      isImage,
      metadataStripped: obj.customMetadata?.stripped === 'true',
    });
  }

  files.sort((a, b) => (a.uploaded < b.uploaded ? 1 : a.uploaded > b.uploaded ? -1 : a.name.localeCompare(b.name)));

  return {
    prefix,
    baseUrl,
    folders,
    files,
    truncated: listed.truncated,
    cursor: listed.cursor,
  };
}

export async function createFolder(bucket: R2Bucket, rawFolderPath: string): Promise<FolderEntry> {
  const prefix = normalizeFolderPrefix(rawFolderPath);
  if (!prefix) {
    throw new Error('文件夹名称不能为空');
  }

  const keepKey = `${prefix}${FOLDER_KEEP_FILENAME}`;
  await bucket.put(keepKey, new Uint8Array(0), {
    httpMetadata: { contentType: 'application/x-empty' },
  });

  const parts = prefix.replace(/\/+$/, '').split('/');
  return {
    name: parts[parts.length - 1],
    prefix,
  };
}

export async function uploadFileToR2(
  bucket: R2Bucket,
  env: Env,
  params: {
    data: Uint8Array;
    originalName: string;
    contentType?: string;
    folderPrefix?: string | null;
    customFileName?: string | null;
  }
): Promise<FileEntry> {
  const prefix = normalizeFolderPrefix(params.folderPrefix);
  const ext = getLowerExtension(params.originalName) || guessExtensionFromMime(params.contentType);
  const resolvedContentType =
    (params.contentType && params.contentType !== 'application/octet-stream'
      ? params.contentType
      : MIME_BY_EXTENSION[ext]) || 'application/octet-stream';

  const { data: cleanData, stripped } = stripImageMetadata(params.data, resolvedContentType);

  const fullHash = await computeSha256Hex(cleanData);
  const configuredLen = Number.parseInt(env.HASH_LENGTH || '16', 10);
  const hashLen = Number.isFinite(configuredLen)
    ? Math.min(64, Math.max(8, configuredLen))
    : 16;
  const shortHash = fullHash.slice(0, hashLen);

  let fileName: string;
  if (params.customFileName && params.customFileName.trim()) {
    const rawCustom = params.customFileName.trim();
    if (rawCustom.includes('/') || rawCustom.includes('\\') || rawCustom === '..' || rawCustom === '.') {
      throw new Error('文件名不能包含路径分隔符');
    }
    fileName = rawCustom;
  } else {
    fileName = `${shortHash}${ext}`;
  }

  const key = normalizeObjectKey(`${prefix}${fileName}`);
  const uploadedObj = await bucket.put(key, cleanData, {
    httpMetadata: {
      contentType: resolvedContentType,
    },
    customMetadata: {
      sha256: fullHash,
      stripped: String(stripped),
    },
  });

  const baseUrl = getBaseUrl(env);
  const isImage =
    resolvedContentType.startsWith('image/') || IMAGE_EXTENSIONS.has(getLowerExtension(fileName));

  return {
    key,
    name: fileName,
    size: cleanData.byteLength,
    uploaded:
      uploadedObj?.uploaded instanceof Date
        ? uploadedObj.uploaded.toISOString()
        : new Date().toISOString(),
    contentType: resolvedContentType,
    url: buildPublicUrl(baseUrl, key),
    isImage,
    metadataStripped: stripped,
  };
}

/**
 * Streams a single R2 object from `oldKey` to `newKey` without buffering into JS ArrayBuffer memory.
 */
async function streamCopyObject(bucket: R2Bucket, oldKey: string, newKey: string): Promise<boolean> {
  const sourceObj = await bucket.get(oldKey);
  if (!sourceObj) return false;

  const newExt = getLowerExtension(newKey);
  const oldExt = getLowerExtension(oldKey);
  const contentType =
    newExt && newExt !== oldExt && MIME_BY_EXTENSION[newExt]
      ? MIME_BY_EXTENSION[newExt]
      : sourceObj.httpMetadata?.contentType || MIME_BY_EXTENSION[newExt] || 'application/octet-stream';

  await bucket.put(newKey, sourceObj.body, {
    httpMetadata: {
      ...sourceObj.httpMetadata,
      contentType,
    },
    customMetadata: sourceObj.customMetadata,
  });
  return true;
}

/**
 * Executes an array of async tasks with bounded concurrency.
 */
async function runWithConcurrency<T>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<void>
): Promise<void> {
  let index = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (index < items.length) {
      const current = items[index++];
      await worker(current);
    }
  });
  await Promise.all(runners);
}

export async function renameEntry(
  bucket: R2Bucket,
  env: Env,
  params: {
    type: 'file' | 'folder';
    oldPath: string;
    newPath: string;
  }
): Promise<{ oldPath: string; newPath: string; movedCount: number; url?: string }> {
  const baseUrl = getBaseUrl(env);

  if (params.type === 'file') {
    const oldKey = normalizeObjectKey(params.oldPath);
    const newKey = normalizeObjectKey(params.newPath);

    if (oldKey === newKey) {
      return { oldPath: oldKey, newPath: newKey, movedCount: 0, url: buildPublicUrl(baseUrl, newKey) };
    }

    const targetExisting = await bucket.head(newKey);
    if (targetExisting) {
      throw new Error(`目标名称已存在: ${newKey}`);
    }

    const copied = await streamCopyObject(bucket, oldKey, newKey);
    if (!copied) {
      throw new Error(`原文件不存在: ${oldKey}`);
    }
    await bucket.delete(oldKey);

    return {
      oldPath: oldKey,
      newPath: newKey,
      movedCount: 1,
      url: buildPublicUrl(baseUrl, newKey),
    };
  }

  const oldPrefix = normalizeFolderPrefix(params.oldPath);
  const newPrefix = normalizeFolderPrefix(params.newPath);

  if (!oldPrefix || !newPrefix) {
    throw new Error('根目录不支持重命名');
  }
  if (oldPrefix === newPrefix) {
    return { oldPath: oldPrefix, newPath: newPrefix, movedCount: 0 };
  }
  if (newPrefix.startsWith(oldPrefix)) {
    throw new Error('不能将文件夹移动到其自身的子目录中');
  }

  const existingTarget = await bucket.list({ prefix: newPrefix, limit: 1 });
  if (existingTarget.objects.length > 0) {
    throw new Error(`目标文件夹已存在: ${newPrefix.replace(/\/$/, '')}`);
  }

  const allObjects = await listAllObjectsByPrefix(bucket, oldPrefix);
  if (allObjects.length === 0) {
    await createFolder(bucket, newPrefix);
    return { oldPath: oldPrefix, newPath: newPrefix, movedCount: 1 };
  }

  const keysToDelete: string[] = [];
  await runWithConcurrency(allObjects, 16, async (item) => {
    const relativeKey = item.key.slice(oldPrefix.length);
    const targetKey = `${newPrefix}${relativeKey}`;
    const copied = await streamCopyObject(bucket, item.key, targetKey);
    if (copied) {
      keysToDelete.push(item.key);
    }
  });

  if (keysToDelete.length > 0) {
    await deleteKeysInBatches(bucket, keysToDelete);
  }

  return {
    oldPath: oldPrefix,
    newPath: newPrefix,
    movedCount: keysToDelete.length,
  };
}

export async function deleteEntry(
  bucket: R2Bucket,
  params: { type: 'file' | 'folder'; path: string }
): Promise<{ deletedCount: number }> {
  if (params.type === 'file') {
    const key = normalizeObjectKey(params.path);
    await bucket.delete(key);
    return { deletedCount: 1 };
  }

  const prefix = normalizeFolderPrefix(params.path);
  if (!prefix) {
    throw new Error('不能直接删除根目录');
  }

  const allObjects = await listAllObjectsByPrefix(bucket, prefix);
  const keys = allObjects.map((o) => o.key);
  if (keys.length > 0) {
    await deleteKeysInBatches(bucket, keys);
  }
  return { deletedCount: keys.length };
}

/**
 * Moves one or more files/folders into `targetFolder` concurrently using streaming copy + single batch delete.
 */
export async function moveEntries(
  bucket: R2Bucket,
  env: Env,
  params: {
    items: Array<{ type: 'file' | 'folder'; path: string }>;
    targetFolder: string;
  }
): Promise<{ movedCount: number }> {
  const targetPrefix = normalizeFolderPrefix(params.targetFolder);
  const filePairs: Array<{ oldKey: string; newKey: string }> = [];
  const folderTasks: Array<{ oldPrefix: string; newPrefix: string }> = [];

  for (const item of params.items) {
    if (item.type === 'file') {
      const oldKey = normalizeObjectKey(item.path);
      const segments = oldKey.split('/');
      const fileName = segments[segments.length - 1];
      const newKey = `${targetPrefix}${fileName}`;
      if (oldKey !== newKey) {
        filePairs.push({ oldKey, newKey });
      }
    } else if (item.type === 'folder') {
      const oldPrefix = normalizeFolderPrefix(item.path);
      if (!oldPrefix) continue;
      const segments = oldPrefix.replace(/\/+$/, '').split('/');
      const folderName = segments[segments.length - 1];
      const newPrefix = `${targetPrefix}${folderName}/`;
      if (oldPrefix !== newPrefix) {
        folderTasks.push({ oldPrefix, newPrefix });
      }
    }
  }

  let totalMoved = 0;

  // Move all selected files in parallel and batch-delete old keys in one call
  if (filePairs.length > 0) {
    const keysToDelete: string[] = [];
    await runWithConcurrency(filePairs, 16, async ({ oldKey, newKey }) => {
      const existing = await bucket.head(newKey);
      if (existing) {
        throw new Error(`目标位置已存在同名文件: ${newKey}`);
      }
      const copied = await streamCopyObject(bucket, oldKey, newKey);
      if (copied) {
        keysToDelete.push(oldKey);
      }
    });
    if (keysToDelete.length > 0) {
      await deleteKeysInBatches(bucket, keysToDelete);
      totalMoved += keysToDelete.length;
    }
  }

  // Move selected folders (each folder's contents are already copied with 16x concurrency)
  for (const { oldPrefix, newPrefix } of folderTasks) {
    const res = await renameEntry(bucket, env, {
      type: 'folder',
      oldPath: oldPrefix,
      newPath: newPrefix,
    });
    totalMoved += res.movedCount;
  }

  return { movedCount: totalMoved };
}

async function listAllObjectsByPrefix(bucket: R2Bucket, prefix: string) {
  const results = [];
  let cursor: string | undefined;
  do {
    const res = await bucket.list({ prefix, cursor, limit: 1000 });
    results.push(...res.objects);
    cursor = res.truncated ? res.cursor : undefined;
  } while (cursor);
  return results;
}

async function deleteKeysInBatches(bucket: R2Bucket, keys: string[]) {
  const BATCH_SIZE = 500;
  for (let i = 0; i < keys.length; i += BATCH_SIZE) {
    await bucket.delete(keys.slice(i, i + BATCH_SIZE));
  }
}

export async function computeSha256Hex(data: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', data as BufferSource);
  const bytes = new Uint8Array(digest);
  let hex = '';
  for (let i = 0; i < bytes.length; i++) {
    hex += bytes[i].toString(16).padStart(2, '0');
  }
  return hex;
}

function getLowerExtension(filename: string): string {
  const lastDot = filename.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === filename.length - 1) return '';
  const ext = filename.slice(lastDot).toLowerCase();
  return /^\.[a-z0-9]{1,12}$/.test(ext) ? ext : '';
}

function guessExtensionFromMime(mime?: string): string {
  if (!mime) return '';
  const clean = mime.split(';')[0].trim().toLowerCase();
  for (const [ext, m] of Object.entries(MIME_BY_EXTENSION)) {
    if (m.split(';')[0] === clean) return ext;
  }
  return '';
}
