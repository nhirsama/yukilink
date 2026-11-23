import {
  createFolder,
  deleteEntry,
  getBaseUrl,
  listDirectory,
  listSubfoldersAtLevel,
  moveEntries,
  normalizeObjectKey,
  renameEntry,
  uploadFileToR2,
} from './storage.ts';
import type { Env } from './types.ts';
import { renderAdminHtml } from './ui.ts';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    if (!env.BUCKET) {
      return jsonResponse({ error: '未绑定 R2 存储桶 (env.BUCKET)' }, 500);
    }

    const url = new URL(request.url);
    const { pathname } = url;
    const method = request.method.toUpperCase();

    try {
      if (method === 'GET' && (pathname === '/' || pathname === '/index.html')) {
        const html = renderAdminHtml(getBaseUrl(env));
        return new Response(html, {
          status: 200,
          headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'no-store',
          },
        });
      }

      if (method === 'GET' && pathname === '/api/list') {
        const prefix = url.searchParams.get('prefix') || '';
        const cursor = url.searchParams.get('cursor') || undefined;
        const listing = await listDirectory(env.BUCKET, env, prefix, cursor);
        return jsonResponse(listing);
      }

      // Lists only immediate subfolders at a single directory level via delimiter: '/'
      if (method === 'GET' && pathname === '/api/folders') {
        const prefix = url.searchParams.get('prefix') || '';
        const result = await listSubfoldersAtLevel(env.BUCKET, prefix);
        return jsonResponse(result);
      }

      if (method === 'POST' && pathname === '/api/folder') {
        const body = (await request.json()) as { path?: string };
        if (!body.path || !body.path.trim()) {
          return jsonResponse({ error: '文件夹路径不能为空' }, 400);
        }
        const folder = await createFolder(env.BUCKET, body.path);
        return jsonResponse({ ok: true, folder }, 201);
      }

      if (method === 'POST' && pathname === '/api/upload') {
        const contentTypeHeader = request.headers.get('Content-Type') || '';

        if (contentTypeHeader.includes('multipart/form-data')) {
          const formData = await request.formData();
          const folder = (formData.get('folder') as string | null) || url.searchParams.get('folder') || '';
          const customName =
            (formData.get('customName') as string | null) || url.searchParams.get('customName') || null;
          const fileEntry = formData.get('file');

          if (!fileEntry || typeof fileEntry === 'string') {
            return jsonResponse({ error: '未找到上传的文件字段 (file)' }, 400);
          }

          const blob = fileEntry as File;
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const saved = await uploadFileToR2(env.BUCKET, env, {
            data: bytes,
            originalName: blob.name || 'upload.bin',
            contentType: blob.type || undefined,
            folderPrefix: folder,
            customFileName: customName,
          });
          return jsonResponse({ ok: true, file: saved }, 201);
        }

        const folder = url.searchParams.get('folder') || '';
        const filename =
          url.searchParams.get('filename') ||
          request.headers.get('X-File-Name') ||
          'upload.bin';
        const customName = url.searchParams.get('customName') || null;
        const bytes = new Uint8Array(await request.arrayBuffer());
        if (bytes.byteLength === 0) {
          return jsonResponse({ error: '上传文件内容为空' }, 400);
        }

        const saved = await uploadFileToR2(env.BUCKET, env, {
          data: bytes,
          originalName: filename,
          contentType: contentTypeHeader || undefined,
          folderPrefix: folder,
          customFileName: customName,
        });
        return jsonResponse({ ok: true, file: saved }, 201);
      }

      if (method === 'POST' && pathname === '/api/rename') {
        const body = (await request.json()) as {
          type?: 'file' | 'folder';
          oldPath?: string;
          newPath?: string;
        };
        if (body.type !== 'file' && body.type !== 'folder') {
          return jsonResponse({ error: 'type 必须为 "file" 或 "folder"' }, 400);
        }
        if (!body.oldPath || !body.newPath) {
          return jsonResponse({ error: 'oldPath 与 newPath 不能为空' }, 400);
        }
        const result = await renameEntry(env.BUCKET, env, {
          type: body.type,
          oldPath: body.oldPath,
          newPath: body.newPath,
        });
        return jsonResponse({ ok: true, ...result });
      }

      if (method === 'POST' && pathname === '/api/move') {
        const body = (await request.json()) as {
          items?: Array<{ type: 'file' | 'folder'; path: string }>;
          targetFolder?: string;
        };
        if (!Array.isArray(body.items) || body.items.length === 0) {
          return jsonResponse({ error: '请选择要移动的项目' }, 400);
        }
        const result = await moveEntries(env.BUCKET, env, {
          items: body.items,
          targetFolder: typeof body.targetFolder === 'string' ? body.targetFolder : '',
        });
        return jsonResponse({ ok: true, ...result });
      }

      if ((method === 'POST' || method === 'DELETE') && pathname === '/api/delete') {
        const body = (await request.json()) as {
          type?: 'file' | 'folder';
          path?: string;
          items?: Array<{ type: 'file' | 'folder'; path: string }>;
        };
        if (Array.isArray(body.items) && body.items.length > 0) {
          let deletedCount = 0;
          await Promise.all(
            body.items.map(async (item) => {
              if (item.type === 'file' || item.type === 'folder') {
                const res = await deleteEntry(env.BUCKET, { type: item.type, path: item.path });
                deletedCount += res.deletedCount;
              }
            })
          );
          return jsonResponse({ ok: true, deletedCount });
        }
        if (body.type !== 'file' && body.type !== 'folder') {
          return jsonResponse({ error: 'type 必须为 "file" 或 "folder"' }, 400);
        }
        if (!body.path) {
          return jsonResponse({ error: 'path 不能为空' }, 400);
        }
        const result = await deleteEntry(env.BUCKET, {
          type: body.type,
          path: body.path,
        });
        return jsonResponse({ ok: true, ...result });
      }

      if (method === 'GET' && pathname === '/api/raw') {
        const rawKey = url.searchParams.get('key') || '';
        const key = normalizeObjectKey(rawKey);
        const obj = await env.BUCKET.get(key);
        if (!obj) {
          return jsonResponse({ error: '文件不存在' }, 404);
        }
        const headers = new Headers();
        if (obj.httpMetadata?.contentType) {
          headers.set('Content-Type', obj.httpMetadata.contentType);
        }
        headers.set('ETag', obj.httpEtag);
        headers.set('Cache-Control', 'private, max-age=3600');
        return new Response(obj.body, { status: 200, headers });
      }

      return jsonResponse({ error: 'Not Found' }, 404);
    } catch (err) {
      const message = err instanceof Error ? err.message : '请求失败';
      return jsonResponse({ error: message }, 400);
    }
  },
};

function jsonResponse(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}
