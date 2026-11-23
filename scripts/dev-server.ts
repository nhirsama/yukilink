import fs from 'node:fs/promises';
import http from 'node:http';
import path from 'node:path';
import worker from '../src/index.ts';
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

interface StoredMeta {
  uploaded: string;
  httpMetadata?: R2HTTPMetadata;
  customMetadata?: Record<string, string>;
}

/**
 * Local disk-backed R2Bucket simulator for zero-dependency local browser testing.
 * Files are stored directly under `.local-r2/objects/<key>` so you can inspect them on disk.
 */
class LocalDiskR2Bucket implements R2Bucket {
  private rootDir: string;
  private objectsDir: string;
  private metaFile: string;
  private metaMap = new Map<string, StoredMeta>();
  private initialized = false;

  constructor(baseDir: string) {
    this.rootDir = baseDir;
    this.objectsDir = path.join(baseDir, 'objects');
    this.metaFile = path.join(baseDir, 'metadata.json');
  }

  private async init() {
    if (this.initialized) return;
    await fs.mkdir(this.objectsDir, { recursive: true });
    try {
      const raw = await fs.readFile(this.metaFile, 'utf-8');
      const parsed = JSON.parse(raw) as Record<string, StoredMeta>;
      for (const [k, v] of Object.entries(parsed)) {
        this.metaMap.set(k, v);
      }
    } catch {
      // ignore if metadata.json doesn't exist yet
    }
    this.initialized = true;
  }

  private async saveMeta() {
    const obj: Record<string, StoredMeta> = {};
    for (const [k, v] of this.metaMap.entries()) {
      obj[k] = v;
    }
    await fs.writeFile(this.metaFile, JSON.stringify(obj, null, 2), 'utf-8');
  }

  private filePathForKey(key: string): string {
    const resolved = path.resolve(this.objectsDir, key);
    if (!resolved.startsWith(path.resolve(this.objectsDir))) {
      throw new Error('Invalid key path');
    }
    return resolved;
  }

  async head(key: string): Promise<R2Object | null> {
    await this.init();
    const fp = this.filePathForKey(key);
    try {
      const stat = await fs.stat(fp);
      if (!stat.isFile()) return null;
      return this.toR2Object(key, stat.size, stat.mtime);
    } catch {
      return null;
    }
  }

  async get(key: string): Promise<R2ObjectBody | null> {
    await this.init();
    const fp = this.filePathForKey(key);
    try {
      const bytes = new Uint8Array(await fs.readFile(fp));
      const stat = await fs.stat(fp);
      const base = this.toR2Object(key, bytes.byteLength, stat.mtime);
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
    } catch {
      return null;
    }
  }

  async put(
    key: string,
    value: ReadableStream | ArrayBuffer | ArrayBufferView | string | Blob | null,
    options?: R2PutOptions
  ): Promise<R2Object> {
    await this.init();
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

    const fp = this.filePathForKey(key);
    await fs.mkdir(path.dirname(fp), { recursive: true });
    await fs.writeFile(fp, bytes);

    const now = new Date();
    this.metaMap.set(key, {
      uploaded: now.toISOString(),
      httpMetadata: options?.httpMetadata,
      customMetadata: options?.customMetadata,
    });
    await this.saveMeta();

    return this.toR2Object(key, bytes.byteLength, now);
  }

  async delete(keys: string | string[]): Promise<void> {
    await this.init();
    const list = Array.isArray(keys) ? keys : [keys];
    for (const k of list) {
      const fp = this.filePathForKey(k);
      await fs.rm(fp, { force: true });
      this.metaMap.delete(k);
    }
    await this.saveMeta();
  }

  async list(options?: R2ListOptions): Promise<R2Objects> {
    await this.init();
    const prefix = options?.prefix || '';
    const delimiter = options?.delimiter;
    const allFiles = await this.walkFiles(this.objectsDir);

    const objects: R2Object[] = [];
    const delimitedSet = new Set<string>();

    for (const { key, size, mtime } of allFiles) {
      if (!key.startsWith(prefix)) continue;
      const rest = key.slice(prefix.length);
      if (delimiter && rest.includes(delimiter)) {
        const idx = rest.indexOf(delimiter);
        const dirPrefix = prefix + rest.slice(0, idx + delimiter.length);
        delimitedSet.add(dirPrefix);
      } else {
        objects.push(this.toR2Object(key, size, mtime));
      }
    }

    return {
      objects,
      truncated: false,
      delimitedPrefixes: Array.from(delimitedSet),
    };
  }

  private async walkFiles(
    dir: string
  ): Promise<Array<{ key: string; size: number; mtime: Date }>> {
    const out: Array<{ key: string; size: number; mtime: Date }> = [];
    let entries;
    try {
      entries = await fs.readdir(dir, { withFileTypes: true });
    } catch {
      return out;
    }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        out.push(...(await this.walkFiles(full)));
      } else if (entry.isFile()) {
        const stat = await fs.stat(full);
        const rel = path.relative(this.objectsDir, full).split(path.sep).join('/');
        out.push({ key: rel, size: stat.size, mtime: stat.mtime });
      }
    }
    out.sort((a, b) => a.key.localeCompare(b.key));
    return out;
  }

  private toR2Object(key: string, size: number, fallbackDate: Date): R2Object {
    const meta = this.metaMap.get(key);
    return {
      key,
      version: 'local',
      size,
      etag: 'local-etag',
      httpEtag: '"local-etag"',
      uploaded: meta ? new Date(meta.uploaded) : fallbackDate,
      httpMetadata: meta?.httpMetadata,
      customMetadata: meta?.customMetadata,
    };
  }
}

const PORT = Number(process.env.PORT || 8787);
const LOCAL_R2_DIR = path.resolve(process.cwd(), '.local-r2');
const bucket = new LocalDiskR2Bucket(LOCAL_R2_DIR);

const env: Env = {
  BUCKET: bucket,
  PUBLIC_BASE_URL: process.env.PUBLIC_BASE_URL || '',
  HASH_LENGTH: process.env.HASH_LENGTH || '16',
};

const server = http.createServer(async (req, res) => {
  try {
    const host = req.headers.host || `127.0.0.1:${PORT}`;
    const url = `http://${host}${req.url || '/'}`;

    const chunks: Buffer[] = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    const bodyBuffer = Buffer.concat(chunks);

    const headers = new Headers();
    for (const [k, v] of Object.entries(req.headers)) {
      if (Array.isArray(v)) {
        for (const item of v) headers.append(k, item);
      } else if (typeof v === 'string') {
        headers.set(k, v);
      }
    }

    const method = req.method || 'GET';
    const hasBody = method !== 'GET' && method !== 'HEAD' && bodyBuffer.byteLength > 0;

    const webReq = new Request(url, {
      method,
      headers,
      body: hasBody ? bodyBuffer : undefined,
    });

    const webRes = await worker.fetch(webReq, env);

    res.statusCode = webRes.status;
    webRes.headers.forEach((val, key) => {
      res.setHeader(key, val);
    });

    if (webRes.body) {
      const arrayBuf = await webRes.arrayBuffer();
      res.end(Buffer.from(arrayBuf));
    } else {
      res.end();
    }
  } catch (err) {
    res.statusCode = 500;
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.end(JSON.stringify({ error: err instanceof Error ? err.message : String(err) }));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`\n🚀 YukiLink 本地测试服务已启动:`);
  console.log(`👉 浏览器访问: http://127.0.0.1:${PORT}`);
  console.log(`📂 本地模拟 R2 存储桶目录: ${LOCAL_R2_DIR}/objects\n`);
});
