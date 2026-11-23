import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import worker from '../src/index.ts';
import { stripImageMetadata } from '../src/metadata.ts';
import type {
  Env,
  R2Bucket,
  R2HTTPMetadata,
  R2ListOptions,
  R2Object,
  R2ObjectBody,
  R2Objects,
  R2PutOptions,
} from '../src/types.ts';

class MemoryR2Bucket implements R2Bucket {
  private store = new Map<
    string,
    {
      data: Uint8Array;
      uploaded: Date;
      httpMetadata?: R2HTTPMetadata;
      customMetadata?: Record<string, string>;
    }
  >();

  async head(key: string): Promise<R2Object | null> {
    const item = this.store.get(key);
    if (!item) return null;
    return this.toR2Object(key, item);
  }

  async get(key: string): Promise<R2ObjectBody | null> {
    const item = this.store.get(key);
    if (!item) return null;
    const base = this.toR2Object(key, item);
    const bytes = item.data;
    return {
      ...base,
      body: new ReadableStream({
        start(controller) {
          controller.enqueue(bytes);
          controller.close();
        },
      }),
      bodyUsed: false,
      async arrayBuffer() {
        return bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
      },
      async text() {
        return new TextDecoder().decode(bytes);
      },
      async json<T = unknown>() {
        return JSON.parse(new TextDecoder().decode(bytes)) as T;
      },
      async blob() {
        return new Blob([bytes]);
      },
    };
  }

  async put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: R2PutOptions
  ): Promise<R2Object> {
    let bytes: Uint8Array;
    if (value === null) {
      bytes = new Uint8Array(0);
    } else if (typeof value === 'string') {
      bytes = new TextEncoder().encode(value);
    } else if (value instanceof ArrayBuffer) {
      bytes = new Uint8Array(value);
    } else if (ArrayBuffer.isView(value)) {
      bytes = new Uint8Array(value.buffer, value.byteOffset, value.byteLength);
    } else if (value instanceof Blob) {
      bytes = new Uint8Array(await value.arrayBuffer());
    } else {
      const reader = value.getReader();
      const chunks: Uint8Array[] = [];
      while (true) {
        const { done, value: chunk } = await reader.read();
        if (done) break;
        chunks.push(chunk);
      }
      let len = 0;
      for (const c of chunks) len += c.byteLength;
      bytes = new Uint8Array(len);
      let off = 0;
      for (const c of chunks) {
        bytes.set(c, off);
        off += c.byteLength;
      }
    }

    const entry = {
      data: new Uint8Array(bytes),
      uploaded: new Date(),
      httpMetadata: options?.httpMetadata,
      customMetadata: options?.customMetadata,
    };
    this.store.set(key, entry);
    return this.toR2Object(key, entry);
  }

  async delete(keys: string | string[]): Promise<void> {
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      this.store.delete(k);
    }
  }

  async list(options?: R2ListOptions): Promise<R2Objects> {
    const prefix = options?.prefix || '';
    const delimiter = options?.delimiter;
    const objects: R2Object[] = [];
    const delimitedSet = new Set<string>();

    const sortedKeys = Array.from(this.store.keys()).sort();
    for (const key of sortedKeys) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      if (delimiter && rest.includes(delimiter)) {
        const idx = rest.indexOf(delimiter);
        const dirPrefix = prefix + rest.slice(0, idx + delimiter.length);
        delimitedSet.add(dirPrefix);
      } else {
        const item = this.store.get(key)!;
        objects.push(this.toR2Object(key, item));
      }
    }

    return {
      objects,
      truncated: false,
      delimitedPrefixes: Array.from(delimitedSet),
    };
  }

  private toR2Object(
    key: string,
    item: {
      data: Uint8Array;
      uploaded: Date;
      httpMetadata?: R2HTTPMetadata;
      customMetadata?: Record<string, string>;
    }
  ): R2Object {
    return {
      key,
      version: 'v1',
      size: item.data.byteLength,
      etag: 'etag',
      httpEtag: '"etag"',
      uploaded: item.uploaded,
      httpMetadata: item.httpMetadata,
      customMetadata: item.customMetadata,
    };
  }
}

/**
 * Helper to construct a synthetic JPEG containing APP1 (EXIF), COM (Comment), and SOS image scan data.
 */
function buildTestJpegWithExifAndComment(): Uint8Array {
  // SOI: FF D8
  // APP1 (FF E1): length 16, "Exif\0\0GPS_SECRET"
  // COM (FF FE): length 10, "MY_COMMENT"
  // SOS (FF DA): dummy scan bytes + EOI (FF D9)
  return new Uint8Array([
    0xff, 0xd8, // SOI
    0xff, 0xe1, 0x00, 0x10, 0x45, 0x78, 0x69, 0x66, 0x00, 0x00, 0x47, 0x50, 0x53, 0x5f, 0x31, 0x32, 0x33, 0x34,
    0xff, 0xfe, 0x00, 0x0a, 0x53, 0x45, 0x43, 0x52, 0x45, 0x54, 0x31, 0x32,
    0xff, 0xda, 0x00, 0x04, 0x00, 0x00, 0xaa, 0xbb, 0xff, 0xd9,
  ]);
}

/**
 * Helper to construct a synthetic PNG containing IHDR, tEXt (metadata), eXIf (metadata), IDAT, IEND.
 */
function buildTestPngWithMetadata(): Uint8Array {
  const sig = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const makeChunk = (type: string, data: Uint8Array) => {
    const out = new Uint8Array(12 + data.byteLength);
    const view = new DataView(out.buffer);
    view.setUint32(0, data.byteLength, false);
    for (let i = 0; i < 4; i++) out[4 + i] = type.charCodeAt(i);
    out.set(data, 8);
    view.setUint32(8 + data.byteLength, 0x12345678, false); // dummy CRC
    return out;
  };
  const ihdr = makeChunk('IHDR', new Uint8Array(13));
  const text = makeChunk('tEXt', new TextEncoder().encode('Author\0SecretUser'));
  const exif = makeChunk('eXIf', new TextEncoder().encode('GPS_COORDS'));
  const idat = makeChunk('IDAT', new Uint8Array([1, 2, 3, 4]));
  const iend = makeChunk('IEND', new Uint8Array(0));

  const total = sig.byteLength + ihdr.byteLength + text.byteLength + exif.byteLength + idat.byteLength + iend.byteLength;
  const res = new Uint8Array(total);
  let off = 0;
  for (const part of [sig, ihdr, text, exif, idat, iend]) {
    res.set(part, off);
    off += part.byteLength;
  }
  return res;
}

describe('Image Metadata Stripping', () => {
  it('strips APP1 (EXIF) and COM (Comments) from JPEG losslessly', () => {
    const raw = buildTestJpegWithExifAndComment();
    const result = stripImageMetadata(raw, 'image/jpeg');
    assert.equal(result.stripped, true);
    assert.ok(result.removedBytes > 0);
    // Stripped JPEG should only contain SOI (2 bytes) + SOS to EOI (10 bytes) = 12 bytes
    assert.equal(result.data.byteLength, 12);
    assert.equal(result.data[0], 0xff);
    assert.equal(result.data[1], 0xd8);
    assert.equal(result.data[2], 0xff);
    assert.equal(result.data[3], 0xda);
  });

  it('strips tEXt and eXIf chunks from PNG while preserving IHDR, IDAT, IEND', () => {
    const raw = buildTestPngWithMetadata();
    const result = stripImageMetadata(raw, 'image/png');
    assert.equal(result.stripped, true);
    const decoded = new TextDecoder().decode(result.data);
    assert.equal(decoded.includes('SecretUser'), false);
    assert.equal(decoded.includes('GPS_COORDS'), false);
    assert.equal(decoded.includes('IHDR'), true);
    assert.equal(decoded.includes('IDAT'), true);
    assert.equal(decoded.includes('IEND'), true);
  });

  it('strips EXIF and XMP chunks from WebP and clears VP8X metadata flags', () => {
    // Construct a minimal RIFF WEBP with VP8X (flags=0x0C for EXIF+XMP) + EXIF chunk + VP8L chunk
    const vp8xPayload = new Uint8Array(10);
    vp8xPayload[0] = 0x0c; // EXIF (0x08) | XMP (0x04)
    const exifPayload = new TextEncoder().encode('SECRET_WEBP_EXIF');
    const vp8lPayload = new Uint8Array([0x2f, 0x00, 0x00, 0x00]);

    const totalSize = 12 + (8 + 10) + (8 + exifPayload.byteLength) + (8 + vp8lPayload.byteLength);
    const webp = new Uint8Array(totalSize);
    const view = new DataView(webp.buffer);
    webp.set(new TextEncoder().encode('RIFF'), 0);
    view.setUint32(4, totalSize - 8, true);
    webp.set(new TextEncoder().encode('WEBP'), 8);

    let offset = 12;
    webp.set(new TextEncoder().encode('VP8X'), offset);
    view.setUint32(offset + 4, 10, true);
    webp.set(vp8xPayload, offset + 8);
    offset += 18;

    webp.set(new TextEncoder().encode('EXIF'), offset);
    view.setUint32(offset + 4, exifPayload.byteLength, true);
    webp.set(exifPayload, offset + 8);
    offset += 8 + exifPayload.byteLength;

    webp.set(new TextEncoder().encode('VP8L'), offset);
    view.setUint32(offset + 4, vp8lPayload.byteLength, true);
    webp.set(vp8lPayload, offset + 8);

    const stripped = stripImageMetadata(webp, 'image/webp');
    assert.equal(stripped.stripped, true);
    assert.equal(new TextDecoder().decode(stripped.data).includes('SECRET_WEBP_EXIF'), false);
    // VP8X flags byte at offset 20 should have EXIF & XMP bits cleared
    assert.equal(stripped.data[20] & 0x0c, 0);
  });
});

describe('YukiLink Worker & R2 Single Source of Truth', () => {
  it('supports Base URL env, folder creation, hash upload with metadata stripping, and renaming files & folders', async () => {
    const bucket = new MemoryR2Bucket();
    const env: Env = {
      BUCKET: bucket,
      PUBLIC_BASE_URL: 'https://img.yukilink.com/',
      HASH_LENGTH: '16',
    };

    const headers = {
      'Cf-Access-Authenticated-User-Email': 'admin@example.com',
    };

    // 1. Manually create a folder "docs/2026"
    const folderRes = await worker.fetch(
      new Request('https://worker.local/api/folder', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: 'docs/2026' }),
      }),
      env
    );
    assert.equal(folderRes.status, 201);

    // Verify root directory lists folder "docs"
    const rootListRes = await worker.fetch(
      new Request('https://worker.local/api/list?prefix=', { headers }),
      env
    );
    const rootList = (await rootListRes.json()) as {
      folders: Array<{ name: string; prefix: string }>;
      files: unknown[];
    };
    assert.equal(rootList.folders.length, 1);
    assert.equal(rootList.folders[0].name, 'docs');
    assert.equal(rootList.folders[0].prefix, 'docs/');

    // 3. Upload a JPEG image with EXIF into "docs/2026/"
    const jpegBytes = buildTestJpegWithExifAndComment();
    const form = new FormData();
    form.append('file', new File([jpegBytes], 'photo_with_gps.JPG', { type: 'image/jpeg' }));
    form.append('folder', 'docs/2026');

    const uploadRes = await worker.fetch(
      new Request('https://worker.local/api/upload', {
        method: 'POST',
        headers,
        body: form,
      }),
      env
    );
    assert.equal(uploadRes.status, 201);
    const uploadJson = (await uploadRes.json()) as {
      ok: boolean;
      file: {
        key: string;
        name: string;
        size: number;
        url: string;
        isImage: boolean;
        metadataStripped: boolean;
      };
    };
    assert.equal(uploadJson.ok, true);
    assert.equal(uploadJson.file.metadataStripped, true);
    assert.equal(uploadJson.file.size, 12); // Stripped size
    assert.match(uploadJson.file.name, /^[0-9a-f]{16}\.jpg$/);
    assert.equal(uploadJson.file.key, `docs/2026/${uploadJson.file.name}`);
    assert.equal(uploadJson.file.url, `https://img.yukilink.com/docs/2026/${uploadJson.file.name}`);

    // 4. Upload a non-image file (PDF) into "docs/2026/"
    const pdfBytes = new TextEncoder().encode('%PDF-1.7 sample document content');
    const pdfForm = new FormData();
    pdfForm.append('file', new File([pdfBytes], 'manual.pdf', { type: 'application/pdf' }));
    pdfForm.append('folder', 'docs/2026');

    const pdfUploadRes = await worker.fetch(
      new Request('https://worker.local/api/upload', {
        method: 'POST',
        headers,
        body: pdfForm,
      }),
      env
    );
    assert.equal(pdfUploadRes.status, 201);
    const pdfJson = (await pdfUploadRes.json()) as {
      file: { key: string; name: string; isImage: boolean; metadataStripped: boolean; url: string };
    };
    assert.equal(pdfJson.file.isImage, false);
    assert.equal(pdfJson.file.metadataStripped, false);
    assert.match(pdfJson.file.name, /^[0-9a-f]{16}\.pdf$/);

    // 5. Rename the uploaded file (without keeping old path)
    const oldFileKey = uploadJson.file.key;
    const renameFileRes = await worker.fetch(
      new Request('https://worker.local/api/rename', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'file',
          oldPath: oldFileKey,
          newPath: 'docs/2026/cover-image.jpg',
        }),
      }),
      env
    );
    assert.equal(renameFileRes.status, 200);
    const renameFileJson = (await renameFileRes.json()) as {
      newPath: string;
      url: string;
    };
    assert.equal(renameFileJson.newPath, 'docs/2026/cover-image.jpg');
    assert.equal(renameFileJson.url, 'https://img.yukilink.com/docs/2026/cover-image.jpg');
    // Verify old path no longer exists in R2
    assert.equal(await bucket.head(oldFileKey), null);
    assert.notEqual(await bucket.head('docs/2026/cover-image.jpg'), null);

    // 6. Rename the folder "docs/2026" -> "docs/archive" (without keeping old folder path)
    const renameFolderRes = await worker.fetch(
      new Request('https://worker.local/api/rename', {
        method: 'POST',
        headers: { ...headers, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'folder',
          oldPath: 'docs/2026',
          newPath: 'docs/archive',
        }),
      }),
      env
    );
    assert.equal(renameFolderRes.status, 200);

    // Old path should be gone
    assert.equal(await bucket.head('docs/2026/cover-image.jpg'), null);
    // New paths should exist in R2
    assert.notEqual(await bucket.head('docs/archive/cover-image.jpg'), null);
    assert.notEqual(await bucket.head(`docs/archive/${pdfJson.file.name}`), null);

    // 7. Listing "docs/archive" should return both files with updated URLs
    const archiveListRes = await worker.fetch(
      new Request('https://worker.local/api/list?prefix=docs/archive'),
      env
    );
    const archiveList = (await archiveListRes.json()) as {
      prefix: string;
      files: Array<{ key: string; url: string }>;
    };
    assert.equal(archiveList.prefix, 'docs/archive/');
    assert.equal(archiveList.files.length, 2);
    assert.ok(
      archiveList.files.some(
        (f) =>
          f.key === 'docs/archive/cover-image.jpg' &&
          f.url === 'https://img.yukilink.com/docs/archive/cover-image.jpg'
      )
    );

    // 8. List subfolders hierarchically by level via /api/folders?prefix=... and batch move items via /api/move
    const rootFoldersRes = await worker.fetch(
      new Request('https://worker.local/api/folders?prefix='),
      env
    );
    const rootFoldersJson = (await rootFoldersRes.json()) as {
      prefix: string;
      folders: Array<{ name: string; prefix: string }>;
    };
    assert.equal(rootFoldersJson.prefix, '');
    assert.equal(rootFoldersJson.folders.length, 1);
    assert.equal(rootFoldersJson.folders[0].name, 'docs');
    assert.equal(rootFoldersJson.folders[0].prefix, 'docs/');

    const childFoldersRes = await worker.fetch(
      new Request('https://worker.local/api/folders?prefix=docs/'),
      env
    );
    const childFoldersJson = (await childFoldersRes.json()) as {
      prefix: string;
      folders: Array<{ name: string; prefix: string }>;
    };
    assert.equal(childFoldersJson.prefix, 'docs/');
    assert.equal(childFoldersJson.folders.length, 1);
    assert.equal(childFoldersJson.folders[0].name, 'archive');
    assert.equal(childFoldersJson.folders[0].prefix, 'docs/archive/');

    const moveRes = await worker.fetch(
      new Request('https://worker.local/api/move', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          items: [
            { type: 'file', path: 'docs/archive/cover-image.jpg' },
            { type: 'file', path: `docs/archive/${pdfJson.file.name}` },
          ],
          targetFolder: 'gallery',
        }),
      }),
      env
    );
    assert.equal(moveRes.status, 200);
    assert.equal(await bucket.head('docs/archive/cover-image.jpg'), null);
    assert.notEqual(await bucket.head('gallery/cover-image.jpg'), null);
    assert.notEqual(await bucket.head(`gallery/${pdfJson.file.name}`), null);
  });
});
