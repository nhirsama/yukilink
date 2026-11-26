# YukiLink

基于 **Cloudflare Worker + R2 存储桶** 的轻量相册图床与文件管理服务。

该项目已合并至 [YukiDeck](https://github.com/nhirsama/yukideck).

## 特性

- **R2 存储桶作为唯一数据源**：无需额外数据库（D1 / KV），所有目录结构与文件直接读写自 R2。
- **自动无损抹除图片元数据 + Hash 命名**：上传 JPEG / PNG / WebP 时在二进制容器层无损剥离 EXIF、GPS、XMP、IPTC 与注释块，并以清理后的内容计算 `SHA-256` 哈希作为默认文件名；同时支持上传任意非图片格式文件。
- **文件夹管理与全量改名**：支持手动新建多级文件夹并在目录内传入文件；所有文件与文件夹均支持改名（改名后直接移除原路径）。
- **相册式 Web 界面**：大尺寸相册网格与悬停操作层，支持拖拽、粘贴（`Ctrl+V`）与批量上传、全屏灯箱预览，以及按 `PUBLIC_BASE_URL` 拼接一键复制直链与 Markdown。

## Cloudflare Worker 配置

在 Cloudflare Dashboard 的 Worker **Settings -> Bindings / Variables and Secrets** 中配置：

### 1. R2 Bucket 绑定

| 变量名 (Variable name) | 说明 |
| --- | --- |
| `BUCKET` | 绑定你的 Cloudflare R2 存储桶 |

### 2. 环境变量 (Environment Variables)

| 变量名 | 必填 | 默认值 | 说明 |
| --- | --- | --- | --- |
| `PUBLIC_BASE_URL` | 是 | `""` | R2 公开访问的基础 URL（如 `https://img.example.com`），用于拼接文件外链 |
| `HASH_LENGTH` | 否 | `16` | 上传文件时取 `SHA-256` 哈希的前 N 位作为文件名（范围 `8` ~ `64`） |

## 本地开发与测试

```bash
# 本地启动测试服务 (http://127.0.0.1:8787)
pnpm dev

# 运行单元测试
pnpm test
```
