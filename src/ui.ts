function renderBackdropHtml(): string {
  const motifs: Record<string, [string, string]> = {
    wave: ['0 0 48 16', '<path d="M2 8c4-6 7-6 11 0s7 6 11 0 7-6 11 0 7 6 11 0" />'],
    zigzag: ['0 0 30 14', '<path d="M2 11 8 4l7 7 7-7 6 7" />'],
    ring: ['0 0 18 18', '<circle cx="9" cy="9" r="6.5" />'],
    rings: ['0 0 26 26', '<g><circle cx="13" cy="13" r="10.5" /><circle cx="13" cy="13" r="4.5" /></g>'],
    plus: ['0 0 16 16', '<path d="M8 2v12M2 8h12" />'],
    triangle: ['0 0 24 22', '<path d="M12 3 21 19H3Z" />'],
    diamond: ['0 0 22 22', '<path d="M11 2.5 19.5 11 11 19.5 2.5 11Z" />'],
    arc: ['0 0 26 15', '<path d="M3 13a10 10 0 0 1 20 0" />'],
    sparkle: ['0 0 24 24', '<path d="M12 3c.8 5 4 8.2 9 9-5 .8-8.2 4-9 9-.8-5-4-8.2-9-9 5-.8 8.2-4 9-9Z" />'],
    dots: [
      '0 0 22 22',
      '<g fill="currentColor" stroke="none">' +
        [3, 11, 19]
          .flatMap((y) => [3, 11, 19].map((x) => `<circle cx="${x}" cy="${y}" r="1.3" />`))
          .join('') +
        '</g>',
    ],
  };

  type Item = [string, number, number, number, number, 'blue' | 'pink', string?];
  const wide: Item[] = [
    ['wave', -720, 14, 46, -10, 'blue', 'outer'],
    ['ring', -540, 22, 16, 0, 'pink'],
    ['dots', -780, 41, 22, 0, 'blue', 'outer'],
    ['plus', -480, 48, 14, 0, 'blue'],
    ['triangle', -635, 63, 22, 8, 'blue'],
    ['arc', -760, 79, 26, -15, 'pink', 'outer'],
    ['sparkle', -510, 87, 20, 0, 'blue'],
    ['sparkle', 530, 15, 22, 0, 'pink'],
    ['diamond', 725, 25, 20, 12, 'blue', 'outer'],
    ['wave', 500, 39, 40, 14, 'blue'],
    ['rings', 775, 51, 26, 0, 'blue', 'outer'],
    ['zigzag', 590, 67, 28, -8, 'pink'],
    ['dots', 735, 86, 22, 0, 'blue', 'outer'],
    ['plus', 485, 84, 14, 0, 'blue'],
  ];
  const narrow: Item[] = [
    ['ring', -140, 5, 14, 0, 'pink'],
    ['wave', -60, 9, 34, -8, 'blue'],
    ['sparkle', 130, 6, 18, 0, 'blue'],
    ['plus', -130, 93, 12, 0, 'blue'],
    ['zigzag', 40, 96, 24, -6, 'pink'],
    ['dots', 140, 92, 18, 0, 'blue'],
  ];

  const renderItem = ([kind, x, y, w, r, color, extra]: Item, cls: string) => {
    const [viewBox, shape] = motifs[kind];
    const classes = ['motif', color, extra, cls].filter(Boolean).join(' ');
    return `<span class="${classes}" style="--x:${x}px;--y:${y}%;--w:${w}px;--r:${r}deg"><svg viewBox="${viewBox}" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round">${shape}</svg></span>`;
  };

  return `<div class="page-backdrop" aria-hidden="true">${wide.map((i) => renderItem(i, 'motif-wide')).join('')}${narrow.map((i) => renderItem(i, 'motif-narrow')).join('')}</div>`;
}

export function renderAdminHtml(baseUrl: string): string {
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>YukiLink</title>
  <link rel="preconnect" href="https://cdn.jsdelivr.net" crossorigin="anonymous" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/lxgw-wenkai-webfont@1.7.0/lxgwwenkai-regular.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@fontsource/jetbrains-mono@5.2.8/latin-400.css" />
  <style>
    :root {
      --sans: "LXGW WenKai", "Kaiti SC", KaiTi, STKaiti, serif;
      --mono: "JetBrains Mono", "SFMono-Regular", Consolas, monospace;
      --background: #f5f7fb;
      --surface: #fff;
      --text: #435678;
      --muted: #66768f;
      --border: #e3e9f2;
      --blue: #4f73a8;
      --blue-hover: #44679b;
      --pink: #d7558c;
      color-scheme: light;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      background:
        radial-gradient(680px 460px at 12% 16%, #e9f0fa 0%, transparent 70%),
        radial-gradient(620px 460px at 90% 88%, #fbeff5 0%, transparent 70%),
        var(--background);
      background-attachment: fixed;
      color: var(--text);
      font-family: var(--sans);
      font-size: 16px;
      line-height: 1.65;
      -webkit-font-smoothing: antialiased;
    }
    button, input, select, textarea { font: inherit; }
    button, a, input, select, textarea {
      -webkit-tap-highlight-color: transparent;
      transition: color 150ms, background-color 150ms, border-color 150ms, box-shadow 150ms, transform 150ms, opacity 150ms;
    }
    button, a { touch-action: manipulation; }
    a { color: inherit; text-decoration: none; }
    button { cursor: pointer; }
    button:disabled { cursor: not-allowed; opacity: .52; }
    button:focus-visible, a:focus-visible { outline: 2px solid #83a6d6; outline-offset: 4px; }
    h1, h2, h3, h4, strong, b, th { font-weight: 400; }
    svg { flex-shrink: 0; }
    ::selection { background: #f8d7e9; color: #6e3c58; }

    /* Page backdrop motifs */
    .page-backdrop { position: fixed; inset: 0; z-index: 0; overflow: hidden; pointer-events: none; }
    .motif { position: absolute; left: calc(50% + var(--x)); top: var(--y); width: var(--w); translate: -50% -50%; rotate: var(--r); }
    .motif svg { display: block; width: 100%; height: auto; }
    .motif.blue { color: #bccde4; }
    .motif.pink { color: #e8bdd1; }
    .motif-narrow { display: none; }
    @media (max-width: 1380px) { .motif.outer { display: none; } }
    @media (max-width: 860px) { .motif-wide { display: none; } .motif-narrow { display: block; } }

    /* Wide Album Shell */
    .shell {
      position: relative;
      z-index: 1;
      max-width: 1560px;
      margin: 0 auto;
      padding: 28px 40px 96px;
      min-height: 100dvh;
    }

    /* Top Bar */
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 20px;
      margin-bottom: 24px;
      flex-wrap: wrap;
    }
    .breadcrumbs {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 6px;
      font-size: 21px;
      color: var(--text);
    }
    .crumb {
      color: var(--muted);
      padding: 3px 10px;
      border-radius: 10px;
      cursor: pointer;
    }
    .crumb:hover {
      background: #edf2fa;
      color: var(--blue);
    }
    .crumb.current {
      color: var(--text);
      cursor: default;
      padding-left: 4px;
    }
    .crumb.current:hover {
      background: transparent;
      color: var(--text);
    }
    .crumb-sep {
      color: #b8c6d9;
      font-size: 16px;
      user-select: none;
    }
    .top-actions {
      display: flex;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
    }
    .search-pill {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 7px 14px;
      border-radius: 999px;
      background: #fff;
      border: 1px solid #dfe7f2;
      color: var(--muted);
      width: 240px;
      box-shadow: 0 2px 8px #46628908;
    }
    .search-pill:focus-within {
      border-color: #8baad4;
      box-shadow: 0 0 0 2px #e5eefb;
    }
    .search-pill input {
      border: 0;
      background: transparent;
      font-size: 14px;
      color: var(--text);
      width: 100%;
      outline: none;
    }
    .search-pill input::placeholder { color: #98a7bc; }

    /* Buttons */
    .primary-button, .secondary-button, .small-button, .danger-button, .danger-outline {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      border-radius: 999px;
      font-size: 14px;
      line-height: 1.5;
      padding: 9px 18px;
      white-space: nowrap;
    }
    .primary-button {
      border: 1px solid #a9c3e4;
      background: linear-gradient(180deg, #ebf2fc 0%, #dce9fa 100%);
      color: #2f4d78;
      box-shadow: 0 2px 8px #4f73a81a, inset 0 1px 0 #ffffffd9;
    }
    .primary-button:not(:disabled):hover {
      border-color: #8fb1dc;
      background: linear-gradient(180deg, #e2ecfb 0%, #cfe1f8 100%);
      color: #244068;
      box-shadow: 0 4px 12px #4f73a826, inset 0 1px 0 #ffffffeb;
    }
    .primary-button:not(:disabled):active {
      transform: translateY(.5px);
      box-shadow: 0 1px 4px #4f73a81a;
    }
    .secondary-button, .small-button {
      border: 1px solid #dfe7f2;
      background: #fff;
      color: #536e96;
      box-shadow: 0 2px 8px #46628908;
    }
    .small-button {
      padding: 7px 15px;
      font-size: 13px;
    }
    .secondary-button:not(:disabled):hover, .small-button:not(:disabled):hover {
      border-color: #bdd0ea;
      background: #f7faff;
      color: #3a5780;
    }
    .danger-button {
      border: 1px solid #e4b5c8;
      background: linear-gradient(180deg, #fdf0f5 0%, #f7dfe9 100%);
      color: #9b385f;
      box-shadow: 0 2px 8px #bb456f14, inset 0 1px 0 #ffffffd9;
    }
    .danger-button:not(:disabled):hover {
      border-color: #d698b2;
      background: linear-gradient(180deg, #fbe6ee 0%, #f2d2e0 100%);
      color: #852b4f;
    }
    .danger-outline {
      border: 1px solid #edd5df;
      background: #fff;
      color: #ad4970;
      padding: 7px 15px;
      font-size: 13px;
    }
    .danger-outline:not(:disabled):hover {
      border-color: #dfa9bf;
      background: #fff4f8;
      color: #94365b;
    }
    .icon-button {
      display: inline-grid;
      place-items: center;
      width: 30px;
      height: 30px;
      border: 0;
      background: transparent;
      color: #7a8da8;
      border-radius: 8px;
      padding: 0;
    }
    .icon-button:hover {
      background: #f1f5fb;
      color: #5275a6;
    }
    .icon-button.danger:hover {
      background: #fff4f8;
      color: #ad4970;
    }

    /* Checkbox */
    .check-btn {
      display: inline-grid;
      place-items: center;
      width: 24px;
      height: 24px;
      border-radius: 7px;
      border: 1.5px solid #c5d2e3;
      background: rgba(255, 255, 255, 0.92);
      color: transparent;
      padding: 0;
      flex-shrink: 0;
      backdrop-filter: blur(6px);
      box-shadow: 0 2px 6px rgba(15, 23, 42, 0.12);
    }
    .check-btn:hover {
      border-color: #6d92c7;
      background: #fff;
    }
    .check-btn.checked {
      background: var(--blue);
      border-color: var(--blue);
      color: #fff;
    }

    /* Notice */
    .notice {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      border: 1px solid #dce6f4;
      background: #f4f8fd;
      color: #4d6a91;
      border-radius: 12px;
      padding: 11px 16px;
      font-size: 14px;
      margin-bottom: 20px;
    }
    .notice.error {
      background: #fff5f7;
      border-color: #f0d8e1;
      color: #ae5579;
    }
    .notice.success {
      background: #f2f9f5;
      border-color: #dcece2;
      color: #4d7e66;
    }

    /* Folders Row */
    .folders-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
      gap: 14px;
      margin-bottom: 24px;
    }
    .folder-tile {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding: 12px 12px 12px 14px;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: 0 4px 18px #4662890a;
      cursor: pointer;
    }
    .folder-tile:hover {
      border-color: #b7cce7;
      background: #fcfdff;
      box-shadow: 0 6px 22px #46628914;
    }
    .folder-tile.selected {
      border-color: #799ed0;
      background: #f5f9ff;
      box-shadow: 0 0 0 3px #e3eefc;
    }
    .folder-label {
      display: flex;
      align-items: center;
      gap: 10px;
      min-width: 0;
      flex: 1;
      color: var(--text);
      font-size: 15px;
    }
    .folder-label svg.folder-svg { color: #6d92c7; }
    .folder-label span {
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .folder-check {
      opacity: 0;
      transition: opacity 150ms;
    }
    .folder-tile:hover .folder-check,
    .folder-tile.selected .folder-check,
    body.selection-active .folder-check {
      opacity: 1;
    }
    .folder-ops {
      display: flex;
      align-items: center;
      gap: 2px;
      opacity: 0;
      transition: opacity 150ms;
    }
    .folder-tile:hover .folder-ops,
    .folder-tile:focus-within .folder-ops {
      opacity: 1;
    }

    /* Album Photo Grid */
    .album-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
      gap: 22px;
    }
    .album-item {
      position: relative;
      aspect-ratio: 4 / 3;
      border-radius: 16px;
      background: #fff;
      border: 1px solid var(--border);
      box-shadow: 0 8px 26px #4662890d;
      overflow: hidden;
      cursor: pointer;
      isolation: isolate;
    }
    .album-item:hover {
      border-color: #b7cce7;
      box-shadow: 0 12px 32px #4662891a;
    }
    .album-item.selected {
      border-color: #6d92c7;
      box-shadow: 0 0 0 3px #d8e7fb, 0 12px 32px #4662891a;
    }
    .album-item img {
      width: 100%;
      height: 100%;
      object-fit: cover;
      display: block;
      transition: transform 320ms cubic-bezier(0.22, 1, 0.36, 1);
    }
    .album-item:hover img {
      transform: scale(1.035);
    }

    /* Non-image File Tile inside Album */
    .file-tile-body {
      width: 100%;
      height: 100%;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 10px;
      padding: 24px;
      background: linear-gradient(180deg, #fafcfe 0%, #f3f7fc 100%);
      color: #6d89b0;
      text-align: center;
    }
    .ext-badge {
      display: inline-block;
      padding: 2px 10px;
      border-radius: 999px;
      background: #e9f0fa;
      color: #4f6f9f;
      font-family: var(--mono);
      font-size: 12px;
      text-transform: uppercase;
    }
    .file-tile-name {
      font-family: var(--mono);
      font-size: 13px;
      color: var(--text);
      max-width: 90%;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    /* Always-accessible Checkbox on Album Item */
    .album-check-wrap {
      position: absolute;
      top: 14px;
      left: 14px;
      z-index: 4;
      opacity: 0;
      transition: opacity 160ms ease;
    }
    .album-item:hover .album-check-wrap,
    .album-item.selected .album-check-wrap,
    body.selection-active .album-check-wrap {
      opacity: 1;
    }

    /* Hover Overlay on Album Item */
    .album-overlay {
      position: absolute;
      inset: 0;
      z-index: 2;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      padding: 14px;
      background: linear-gradient(
        180deg,
        rgba(23, 37, 60, 0.62) 0%,
        rgba(23, 37, 60, 0) 36%,
        rgba(23, 37, 60, 0) 62%,
        rgba(23, 37, 60, 0.68) 100%
      );
      opacity: 0;
      pointer-events: none;
      transition: opacity 160ms ease;
    }
    .album-item:hover .album-overlay,
    .album-item:focus-within .album-overlay {
      opacity: 1;
      pointer-events: auto;
    }
    .overlay-top, .overlay-bottom {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 8px;
    }
    .overlay-top {
      padding-left: 34px;
    }
    .overlay-meta {
      min-width: 0;
      color: #fff;
      text-shadow: 0 1px 3px rgba(0, 0, 0, 0.35);
    }
    .overlay-name {
      font-family: var(--mono);
      font-size: 13px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .overlay-size {
      font-size: 11px;
      color: rgba(255, 255, 255, 0.82);
    }
    .overlay-icons {
      display: flex;
      align-items: center;
      gap: 5px;
    }
    .glass-icon-btn {
      display: inline-grid;
      place-items: center;
      width: 32px;
      height: 32px;
      border-radius: 9px;
      border: 1px solid rgba(255, 255, 255, 0.28);
      background: rgba(255, 255, 255, 0.88);
      backdrop-filter: blur(8px);
      color: #3b5378;
      padding: 0;
    }
    .glass-icon-btn:hover {
      background: #fff;
      color: #244068;
      transform: translateY(-1px);
    }
    .glass-icon-btn.danger:hover {
      background: #fff4f8;
      border-color: #f0c5d6;
      color: #ad4970;
    }
    .glass-pill-btn {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      padding: 6px 13px;
      border-radius: 999px;
      border: 1px solid rgba(255, 255, 255, 0.35);
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(8px);
      color: #2f4d78;
      font-size: 12px;
      box-shadow: 0 2px 10px rgba(15, 23, 42, 0.15);
    }
    .glass-pill-btn:hover {
      background: #fff;
      color: #1e3a5f;
      transform: translateY(-1px);
    }
    .glass-pill-btn.copied {
      background: #eef9f2;
      border-color: #b7e1c7;
      color: #386b52;
    }
    .overlay-pills {
      display: flex;
      align-items: center;
      gap: 7px;
    }

    /* Floating Batch Selection Bar */
    .batch-bar {
      position: fixed;
      left: 50%;
      bottom: 26px;
      transform: translateX(-50%) translateY(20px);
      z-index: 18;
      display: flex;
      align-items: center;
      gap: 10px;
      padding: 10px 16px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(10px);
      border: 1px solid #cedcf0;
      box-shadow: 0 14px 42px rgba(41, 74, 113, 0.18);
      opacity: 0;
      pointer-events: none;
      transition: opacity 180ms ease, transform 180ms ease;
      flex-wrap: wrap;
      justify-content: center;
      max-width: calc(100vw - 24px);
    }
    .batch-bar.open {
      opacity: 1;
      pointer-events: auto;
      transform: translateX(-50%) translateY(0);
    }
    .batch-count {
      font-size: 14px;
      color: var(--text);
      padding: 0 8px;
      white-space: nowrap;
    }
    .batch-divider {
      width: 1px;
      height: 20px;
      background: #e3e9f2;
    }

    /* Hierarchical Folder Picker in Move Dialog */
    .move-breadcrumbs {
      display: flex;
      align-items: center;
      flex-wrap: wrap;
      gap: 4px;
      padding: 8px 12px;
      border-radius: 10px;
      background: #f3f7fc;
      border: 1px solid #e1eaf5;
      margin-bottom: 10px;
      font-size: 14px;
    }
    .move-crumb {
      color: var(--blue);
      cursor: pointer;
      padding: 2px 6px;
      border-radius: 6px;
    }
    .move-crumb:hover {
      background: #e4eefc;
    }
    .move-crumb.current {
      color: var(--text);
      cursor: default;
    }
    .move-crumb.current:hover {
      background: transparent;
    }
    .folder-picker-list {
      min-height: 160px;
      max-height: 240px;
      overflow-y: auto;
      border: 1px solid #dfe7f2;
      border-radius: 12px;
      background: #fafcfe;
      padding: 6px;
      margin-bottom: 6px;
      display: flex;
      flex-direction: column;
      gap: 3px;
    }
    .folder-picker-option {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 9px;
      padding: 9px 12px;
      border-radius: 8px;
      border: 0;
      background: transparent;
      color: var(--text);
      font-size: 14px;
      text-align: left;
      width: 100%;
    }
    .folder-picker-option:hover {
      background: #eef3fb;
    }
    .folder-picker-option-left {
      display: flex;
      align-items: center;
      gap: 9px;
      min-width: 0;
    }
    .folder-picker-option svg {
      color: #6d92c7;
    }
    .folder-picker-empty {
      display: flex;
      align-items: center;
      justify-content: center;
      height: 146px;
      color: var(--muted);
      font-size: 13px;
    }

    /* Empty state */
    .empty-panel {
      background: rgba(255, 255, 255, 0.78);
      border: 1px dashed #cdd9ea;
      border-radius: 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 420px;
      padding: 40px;
      text-align: center;
    }
    .empty-icon {
      display: grid;
      place-items: center;
      width: 64px;
      height: 64px;
      border-radius: 18px;
      background: #edf2fa;
      color: #7c97be;
      margin-bottom: 14px;
    }
    .empty-panel h2 {
      font-size: 19px;
      color: var(--text);
      margin: 0 0 18px;
    }

    /* Lightbox Viewer */
    .lightbox {
      position: fixed;
      inset: 0;
      z-index: 30;
      background: rgba(22, 34, 53, 0.82);
      backdrop-filter: blur(8px);
      display: none;
      align-items: center;
      justify-content: center;
      padding: 28px;
    }
    .lightbox.open {
      display: flex;
    }
    .lightbox-img {
      max-width: 92vw;
      max-height: 86dvh;
      object-fit: contain;
      border-radius: 10px;
      box-shadow: 0 24px 80px rgba(0, 0, 0, 0.45);
    }
    .lightbox-top {
      position: fixed;
      top: 20px;
      left: 28px;
      right: 28px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 16px;
      pointer-events: none;
    }
    .lightbox-top > * {
      pointer-events: auto;
    }
    .lightbox-title {
      color: #fff;
      font-family: var(--mono);
      font-size: 14px;
      background: rgba(23, 37, 60, 0.6);
      padding: 6px 14px;
      border-radius: 999px;
      backdrop-filter: blur(6px);
    }
    .lightbox-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    /* Dialog */
    .dialog-overlay {
      position: fixed;
      inset: 0;
      background: #273d6038;
      backdrop-filter: blur(3px);
      z-index: 20;
      display: none;
    }
    .dialog-overlay.open { display: block; }
    .dialog-content {
      position: fixed;
      left: 50%;
      top: 50%;
      transform: translate(-50%, -50%);
      width: calc(100% - 36px);
      max-width: 460px;
      z-index: 21;
      background: #fff;
      border: 1px solid #dfe6f0;
      border-radius: 16px;
      padding: 26px 28px;
      box-shadow: 0 20px 80px #294a7133;
      display: none;
    }
    .dialog-content.open { display: block; }
    .dialog-content h2 {
      font-size: 20px;
      color: var(--text);
      margin: 0 28px 16px 0;
    }
    .dialog-content p {
      font-size: 14px;
      color: var(--muted);
      line-height: 1.7;
      margin: 0 0 18px;
    }
    .dialog-close {
      position: absolute;
      right: 16px;
      top: 16px;
    }
    .field-input {
      display: block;
      width: 100%;
      min-height: 44px;
      padding: 10px 14px;
      border: 1px solid #c5d2e3;
      border-radius: 10px;
      background: #fff;
      color: #455c7e;
      font-size: 15px;
    }
    .field-input:hover { border-color: #a3b6cf; }
    .field-input:focus {
      border-color: #8baad4;
      outline: 2px solid #e5eefb;
      outline-offset: 0;
    }
    .form-actions {
      display: flex;
      align-items: center;
      justify-content: flex-end;
      gap: 10px;
      margin-top: 20px;
    }

    @media (max-width: 760px) {
      .shell { padding: 20px 16px 88px; }
      .album-grid { grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 16px; }
      .search-pill { width: 100%; }
    }
  </style>
</head>
<body>
  ${renderBackdropHtml()}

  <div class="shell">
    <header class="top-bar">
      <nav id="breadcrumbs" class="breadcrumbs" aria-label="目录位置"></nav>

      <div class="top-actions">
        <label class="search-pill">
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input id="searchInput" type="search" placeholder="搜索" />
        </label>

        <input id="fileInput" type="file" multiple hidden />
        <button id="newFolderBtn" class="secondary-button" type="button">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
            <line x1="12" y1="11" x2="12" y2="17" />
            <line x1="9" y1="14" x2="15" y2="14" />
          </svg>
          新建文件夹
        </button>
        <button id="uploadBtn" class="primary-button" type="button">
          <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="17 8 12 3 7 8" />
            <line x1="12" y1="3" x2="12" y2="15" />
          </svg>
          上传
        </button>
      </div>
    </header>

    <div id="noticeBox" class="notice" style="display: none"></div>

    <div id="foldersGrid" class="folders-grid" style="display: none"></div>
    <div id="albumContainer"></div>
  </div>

  <!-- Floating Batch Selection Bar -->
  <div id="batchBar" class="batch-bar" role="region" aria-label="批量操作">
    <span id="batchCount" class="batch-count">已选 0 项</span>
    <button id="batchSelectAllBtn" class="small-button" type="button">全选</button>
    <span class="batch-divider"></span>
    <button id="batchMoveBtn" class="small-button" type="button">移动</button>
    <button id="batchCopyUrlBtn" class="small-button" type="button">复制链接</button>
    <button id="batchCopyMdBtn" class="small-button" type="button">Markdown</button>
    <button id="batchDeleteBtn" class="danger-outline" type="button">删除</button>
    <button id="batchClearBtn" class="icon-button" type="button" title="取消选择" aria-label="取消选择">
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  </div>

  <!-- Lightbox Modal for Photos -->
  <div id="lightbox" class="lightbox" role="dialog" aria-modal="true">
    <div class="lightbox-top">
      <span id="lightboxTitle" class="lightbox-title"></span>
      <div class="lightbox-actions">
        <button id="lightboxCopyUrl" class="glass-pill-btn" type="button">复制链接</button>
        <button id="lightboxCopyMd" class="glass-pill-btn" type="button">Markdown</button>
        <button id="lightboxClose" class="glass-icon-btn" type="button" aria-label="关闭">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
      </div>
    </div>
    <img id="lightboxImg" class="lightbox-img" src="" alt="" />
  </div>

  <!-- Input Dialog (New Folder / Rename) -->
  <div id="dialogOverlay" class="dialog-overlay"></div>
  <div id="inputDialog" class="dialog-content" role="dialog" aria-modal="true">
    <h2 id="inputDialogTitle"></h2>
    <button id="inputDialogClose" class="icon-button dialog-close" type="button" aria-label="关闭">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
    <form id="inputDialogForm">
      <input id="inputDialogField" class="field-input" type="text" required />
      <div class="form-actions">
        <button id="inputDialogCancel" class="small-button" type="button">取消</button>
        <button id="inputDialogSubmit" class="primary-button" type="submit">确认</button>
      </div>
    </form>
  </div>

  <!-- Move Dialog -->
  <div id="moveDialog" class="dialog-content" role="dialog" aria-modal="true">
    <h2 id="moveDialogTitle">移动到</h2>
    <button id="moveDialogClose" class="icon-button dialog-close" type="button" aria-label="关闭">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
    <form id="moveDialogForm">
      <nav id="moveBreadcrumbs" class="move-breadcrumbs" aria-label="目标目录导航"></nav>
      <div id="folderPickerList" class="folder-picker-list"></div>
      <div class="form-actions">
        <button id="moveDialogCancel" class="small-button" type="button">取消</button>
        <button id="moveDialogSubmit" class="primary-button" type="submit">移动到此处</button>
      </div>
    </form>
  </div>

  <!-- Confirm Delete Dialog -->
  <div id="confirmDialog" class="dialog-content" role="dialog" aria-modal="true">
    <h2 id="confirmDialogTitle"></h2>
    <p id="confirmDialogDesc"></p>
    <button id="confirmDialogClose" class="icon-button dialog-close" type="button" aria-label="关闭">
      <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
        <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
    <div class="form-actions">
      <button id="confirmDialogCancel" class="small-button" type="button">取消</button>
      <button id="confirmDialogSubmit" class="danger-button" type="button">删除</button>
    </div>
  </div>

  <script>
    const state = {
      prefix: '',
      baseUrl: ${JSON.stringify(baseUrl)},
      folders: [],
      files: [],
      query: '',
      // Map of selectionId ("file:<key>" or "folder:<prefix>") -> { type, path, name, isImage }
      selected: new Map(),
    };

    const icons = {
      folder: '<svg class="folder-svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
      file: '<svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>',
      move: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><polyline points="12 11 16 15 12 19"/><line x1="8" y1="15" x2="16" y2="15"/></svg>',
      edit: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>',
      trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>',
      copy: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>',
      check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>',
      empty: '<svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="4"/><circle cx="9" cy="9" r="2"/><path d="m21 15-4.5-4.5a2 2 0 0 0-2.8 0L6 18"/></svg>',
    };

    const el = {
      breadcrumbs: document.getElementById('breadcrumbs'),
      fileInput: document.getElementById('fileInput'),
      newFolderBtn: document.getElementById('newFolderBtn'),
      uploadBtn: document.getElementById('uploadBtn'),
      noticeBox: document.getElementById('noticeBox'),
      searchInput: document.getElementById('searchInput'),
      foldersGrid: document.getElementById('foldersGrid'),
      albumContainer: document.getElementById('albumContainer'),
      batchBar: document.getElementById('batchBar'),
      batchCount: document.getElementById('batchCount'),
      batchSelectAllBtn: document.getElementById('batchSelectAllBtn'),
      batchMoveBtn: document.getElementById('batchMoveBtn'),
      batchCopyUrlBtn: document.getElementById('batchCopyUrlBtn'),
      batchCopyMdBtn: document.getElementById('batchCopyMdBtn'),
      batchDeleteBtn: document.getElementById('batchDeleteBtn'),
      batchClearBtn: document.getElementById('batchClearBtn'),
      lightbox: document.getElementById('lightbox'),
      lightboxImg: document.getElementById('lightboxImg'),
      lightboxTitle: document.getElementById('lightboxTitle'),
      lightboxCopyUrl: document.getElementById('lightboxCopyUrl'),
      lightboxCopyMd: document.getElementById('lightboxCopyMd'),
      lightboxClose: document.getElementById('lightboxClose'),
      dialogOverlay: document.getElementById('dialogOverlay'),
      inputDialog: document.getElementById('inputDialog'),
      inputDialogTitle: document.getElementById('inputDialogTitle'),
      inputDialogClose: document.getElementById('inputDialogClose'),
      inputDialogForm: document.getElementById('inputDialogForm'),
      inputDialogField: document.getElementById('inputDialogField'),
      inputDialogCancel: document.getElementById('inputDialogCancel'),
      moveDialog: document.getElementById('moveDialog'),
      moveDialogTitle: document.getElementById('moveDialogTitle'),
      moveDialogClose: document.getElementById('moveDialogClose'),
      moveDialogForm: document.getElementById('moveDialogForm'),
      moveBreadcrumbs: document.getElementById('moveBreadcrumbs'),
      folderPickerList: document.getElementById('folderPickerList'),
      moveDialogCancel: document.getElementById('moveDialogCancel'),
      moveDialogSubmit: document.getElementById('moveDialogSubmit'),
      confirmDialog: document.getElementById('confirmDialog'),
      confirmDialogTitle: document.getElementById('confirmDialogTitle'),
      confirmDialogDesc: document.getElementById('confirmDialogDesc'),
      confirmDialogClose: document.getElementById('confirmDialogClose'),
      confirmDialogCancel: document.getElementById('confirmDialogCancel'),
      confirmDialogSubmit: document.getElementById('confirmDialogSubmit'),
    };

    let noticeTimer = null;
    function showNotice(text, kind = 'info', autoHide = true) {
      el.noticeBox.textContent = text;
      el.noticeBox.className = 'notice ' + (kind === 'error' ? 'error' : kind === 'success' ? 'success' : '');
      el.noticeBox.style.display = 'flex';
      clearTimeout(noticeTimer);
      if (autoHide) {
        noticeTimer = setTimeout(() => {
          el.noticeBox.style.display = 'none';
        }, 2600);
      }
    }

    function buildUrl(key) {
      const encoded = key.split('/').map(s => encodeURIComponent(s)).join('/');
      const base = (state.baseUrl || '').trim().replace(/\\/+$/, '');
      if (!base) {
        return window.location.origin + '/api/raw?key=' + encodeURIComponent(key);
      }
      return base + '/' + encoded;
    }

    function formatBytes(bytes) {
      if (bytes === 0) return '0 B';
      const units = ['B', 'KB', 'MB', 'GB'];
      const i = Math.floor(Math.log(bytes) / Math.log(1024));
      return (bytes / Math.pow(1024, i)).toFixed(i === 0 ? 0 : 1) + ' ' + units[i];
    }

    async function copyToClipboard(value, btn, defaultLabel) {
      try {
        await navigator.clipboard.writeText(value);
      } catch {
        const ta = document.createElement('textarea');
        ta.value = value;
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      if (btn) {
        btn.classList.add('copied');
        btn.innerHTML = icons.check + '<span>已复制</span>';
        setTimeout(() => {
          btn.classList.remove('copied');
          btn.innerHTML = icons.copy + '<span>' + defaultLabel + '</span>';
        }, 1500);
      } else {
        showNotice('已复制到剪贴板', 'success');
      }
    }

    function getFilteredItems() {
      const q = state.query.toLowerCase();
      return {
        folders: state.folders.filter(f => !q || f.name.toLowerCase().includes(q)),
        files: state.files.filter(f => !q || f.name.toLowerCase().includes(q)),
      };
    }

    function toggleSelect(entry) {
      const id = entry.type + ':' + entry.path;
      if (state.selected.has(id)) {
        state.selected.delete(id);
      } else {
        state.selected.set(id, entry);
      }
      updateSelectionUI();
    }

    function updateSelectionUI() {
      const count = state.selected.size;
      document.body.classList.toggle('selection-active', count > 0);
      el.batchBar.classList.toggle('open', count > 0);
      el.batchCount.textContent = '已选 ' + count + ' 项';

      const { folders, files } = getFilteredItems();
      const totalVisible = folders.length + files.length;
      el.batchSelectAllBtn.textContent = count > 0 && count >= totalVisible ? '取消全选' : '全选';

      // Sync check states across rendered DOM nodes
      document.querySelectorAll('[data-select-id]').forEach(node => {
        const id = node.getAttribute('data-select-id');
        const isChecked = state.selected.has(id);
        node.classList.toggle('selected', isChecked);
        const btn = node.querySelector('.check-btn');
        if (btn) btn.classList.toggle('checked', isChecked);
      });
    }

    el.batchSelectAllBtn.onclick = () => {
      const { folders, files } = getFilteredItems();
      const totalVisible = folders.length + files.length;
      if (state.selected.size >= totalVisible && totalVisible > 0) {
        state.selected.clear();
      } else {
        folders.forEach(f => state.selected.set('folder:' + f.prefix, { type: 'folder', path: f.prefix, name: f.name }));
        files.forEach(f => state.selected.set('file:' + f.key, { type: 'file', path: f.key, name: f.name, isImage: f.isImage }));
      }
      updateSelectionUI();
    };

    el.batchClearBtn.onclick = () => {
      state.selected.clear();
      updateSelectionUI();
    };

    el.batchCopyUrlBtn.onclick = () => {
      const urls = [];
      state.selected.forEach(item => {
        if (item.type === 'file') urls.push(buildUrl(item.path));
      });
      if (urls.length === 0) return showNotice('未选中任何文件', 'error');
      copyToClipboard(urls.join('\\n'));
    };

    el.batchCopyMdBtn.onclick = () => {
      const mds = [];
      state.selected.forEach(item => {
        if (item.type === 'file') {
          const url = buildUrl(item.path);
          mds.push(item.isImage ? '![' + item.name + '](' + url + ')' : '[' + item.name + '](' + url + ')');
        }
      });
      if (mds.length === 0) return showNotice('未选中任何文件', 'error');
      copyToClipboard(mds.join('\\n'));
    };

    el.batchMoveBtn.onclick = () => {
      const items = Array.from(state.selected.values());
      if (items.length > 0) openMoveDialog(items);
    };

    el.batchDeleteBtn.onclick = () => {
      const items = Array.from(state.selected.values());
      if (items.length > 0) promptBatchDelete(items);
    };

    async function loadDirectory(prefix = state.prefix) {
      try {
        const res = await fetch('/api/list?prefix=' + encodeURIComponent(prefix));
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '读取失败');

        state.prefix = data.prefix || '';
        state.baseUrl = data.baseUrl || state.baseUrl;
        state.folders = data.folders || [];
        state.files = data.files || [];
        state.selected.clear();
        window.history.replaceState(null, '', state.prefix ? '#' + encodeURIComponent(state.prefix) : '#');
        render();
        updateSelectionUI();
      } catch (err) {
        showNotice(err.message || '读取目录失败', 'error');
      }
    }

    function renderBreadcrumbs() {
      el.breadcrumbs.innerHTML = '';
      const segments = state.prefix ? state.prefix.replace(/\\/+$/, '').split('/') : [];

      const root = document.createElement('span');
      root.className = 'crumb' + (segments.length === 0 ? ' current' : '');
      root.textContent = '相册';
      root.onclick = () => { if (segments.length > 0) loadDirectory(''); };
      el.breadcrumbs.appendChild(root);

      let accum = '';
      segments.forEach((seg, i) => {
        accum += seg + '/';
        const sep = document.createElement('span');
        sep.className = 'crumb-sep';
        sep.textContent = '/';
        el.breadcrumbs.appendChild(sep);

        const isLast = i === segments.length - 1;
        const item = document.createElement('span');
        item.className = 'crumb' + (isLast ? ' current' : '');
        item.textContent = seg;
        const target = accum;
        item.onclick = () => { if (!isLast) loadDirectory(target); };
        el.breadcrumbs.appendChild(item);
      });
    }

    function openLightbox(file, previewSrc, publicUrl) {
      el.lightboxImg.src = previewSrc;
      el.lightboxImg.alt = file.name;
      el.lightboxTitle.textContent = file.name + ' · ' + formatBytes(file.size);
      el.lightboxCopyUrl.innerHTML = icons.copy + '<span>复制链接</span>';
      el.lightboxCopyMd.innerHTML = icons.copy + '<span>Markdown</span>';
      el.lightboxCopyUrl.onclick = (e) => {
        e.stopPropagation();
        copyToClipboard(publicUrl, el.lightboxCopyUrl, '复制链接');
      };
      el.lightboxCopyMd.onclick = (e) => {
        e.stopPropagation();
        copyToClipboard('![' + file.name + '](' + publicUrl + ')', el.lightboxCopyMd, 'Markdown');
      };
      el.lightbox.classList.add('open');
    }

    function closeLightbox() {
      el.lightbox.classList.remove('open');
      el.lightboxImg.src = '';
    }

    el.lightbox.onclick = (e) => {
      if (e.target === el.lightbox) closeLightbox();
    };
    el.lightboxClose.onclick = closeLightbox;

    function createCheckButton(entry) {
      const id = entry.type + ':' + entry.path;
      const btn = document.createElement('button');
      btn.className = 'check-btn' + (state.selected.has(id) ? ' checked' : '');
      btn.type = 'button';
      btn.setAttribute('aria-label', '选择 ' + entry.name);
      btn.innerHTML = icons.check;
      btn.onclick = (e) => {
        e.stopPropagation();
        toggleSelect(entry);
      };
      return btn;
    }

    function render() {
      renderBreadcrumbs();
      const { folders, files } = getFilteredItems();

      // Folders
      if (folders.length > 0) {
        el.foldersGrid.style.display = 'grid';
        el.foldersGrid.innerHTML = '';
        folders.forEach(folder => {
          const entry = { type: 'folder', path: folder.prefix, name: folder.name };
          const selectId = 'folder:' + folder.prefix;

          const item = document.createElement('div');
          item.className = 'folder-tile' + (state.selected.has(selectId) ? ' selected' : '');
          item.setAttribute('data-select-id', selectId);
          item.onclick = () => {
            if (state.selected.size > 0) {
              toggleSelect(entry);
            } else {
              loadDirectory(folder.prefix);
            }
          };

          const label = document.createElement('div');
          label.className = 'folder-label';

          const checkWrap = document.createElement('span');
          checkWrap.className = 'folder-check';
          checkWrap.appendChild(createCheckButton(entry));
          label.appendChild(checkWrap);

          label.insertAdjacentHTML('beforeend', icons.folder);
          const span = document.createElement('span');
          span.textContent = folder.name;
          label.appendChild(span);

          const ops = document.createElement('div');
          ops.className = 'folder-ops';

          const moveBtn = document.createElement('button');
          moveBtn.className = 'icon-button';
          moveBtn.type = 'button';
          moveBtn.title = '移动';
          moveBtn.innerHTML = icons.move;
          moveBtn.onclick = (e) => {
            e.stopPropagation();
            openMoveDialog([entry]);
          };

          const editBtn = document.createElement('button');
          editBtn.className = 'icon-button';
          editBtn.type = 'button';
          editBtn.title = '重命名';
          editBtn.innerHTML = icons.edit;
          editBtn.onclick = (e) => {
            e.stopPropagation();
            promptRenameFolder(folder);
          };

          const delBtn = document.createElement('button');
          delBtn.className = 'icon-button danger';
          delBtn.type = 'button';
          delBtn.title = '删除';
          delBtn.innerHTML = icons.trash;
          delBtn.onclick = (e) => {
            e.stopPropagation();
            promptBatchDelete([entry]);
          };

          ops.appendChild(moveBtn);
          ops.appendChild(editBtn);
          ops.appendChild(delBtn);
          item.appendChild(label);
          item.appendChild(ops);
          el.foldersGrid.appendChild(item);
        });
      } else {
        el.foldersGrid.style.display = 'none';
      }

      // Album Grid
      el.albumContainer.innerHTML = '';
      if (files.length === 0 && folders.length === 0) {
        const empty = document.createElement('div');
        empty.className = 'empty-panel';
        empty.innerHTML = '<span class="empty-icon">' + icons.empty + '</span><h2>暂无内容</h2>';
        const btn = document.createElement('button');
        btn.className = 'primary-button';
        btn.type = 'button';
        btn.textContent = '上传文件';
        btn.onclick = () => el.fileInput.click();
        empty.appendChild(btn);
        el.albumContainer.appendChild(empty);
        return;
      }

      if (files.length === 0) return;

      const grid = document.createElement('div');
      grid.className = 'album-grid';

      files.forEach(file => {
        const publicUrl = buildUrl(file.key);
        const rawUrl = '/api/raw?key=' + encodeURIComponent(file.key);
        const previewSrc = state.baseUrl ? publicUrl : rawUrl;
        const entry = { type: 'file', path: file.key, name: file.name, isImage: file.isImage };
        const selectId = 'file:' + file.key;

        const tile = document.createElement('div');
        tile.className = 'album-item' + (state.selected.has(selectId) ? ' selected' : '');
        tile.setAttribute('data-select-id', selectId);

        // Top-left checkbox
        const checkWrap = document.createElement('div');
        checkWrap.className = 'album-check-wrap';
        checkWrap.appendChild(createCheckButton(entry));
        tile.appendChild(checkWrap);

        if (file.isImage) {
          const img = document.createElement('img');
          img.loading = 'lazy';
          img.src = previewSrc;
          img.alt = file.name;
          img.onerror = () => {
            if (!img.src.endsWith(rawUrl)) img.src = rawUrl;
          };
          tile.appendChild(img);
          tile.onclick = () => {
            if (state.selected.size > 0) {
              toggleSelect(entry);
            } else {
              openLightbox(file, img.src, publicUrl);
            }
          };
        } else {
          const body = document.createElement('div');
          body.className = 'file-tile-body';
          body.innerHTML = icons.file;
          const badge = document.createElement('span');
          badge.className = 'ext-badge';
          const dot = file.name.lastIndexOf('.');
          badge.textContent = dot > 0 ? file.name.slice(dot + 1) : 'FILE';
          const fname = document.createElement('div');
          fname.className = 'file-tile-name';
          fname.textContent = file.name;
          body.appendChild(badge);
          body.appendChild(fname);
          tile.appendChild(body);
          tile.onclick = () => {
            if (state.selected.size > 0) {
              toggleSelect(entry);
            } else {
              window.open(publicUrl, '_blank', 'noopener');
            }
          };
        }

        // Hover overlay
        const overlay = document.createElement('div');
        overlay.className = 'album-overlay';

        const top = document.createElement('div');
        top.className = 'overlay-top';

        const meta = document.createElement('div');
        meta.className = 'overlay-meta';
        const nameEl = document.createElement('div');
        nameEl.className = 'overlay-name';
        nameEl.title = file.name;
        nameEl.textContent = file.name;
        const sizeEl = document.createElement('div');
        sizeEl.className = 'overlay-size';
        sizeEl.textContent = formatBytes(file.size);
        meta.appendChild(nameEl);
        meta.appendChild(sizeEl);

        const iconGroup = document.createElement('div');
        iconGroup.className = 'overlay-icons';

        const moveBtn = document.createElement('button');
        moveBtn.className = 'glass-icon-btn';
        moveBtn.type = 'button';
        moveBtn.title = '移动';
        moveBtn.innerHTML = icons.move;
        moveBtn.onclick = (e) => {
          e.stopPropagation();
          openMoveDialog([entry]);
        };

        const editBtn = document.createElement('button');
        editBtn.className = 'glass-icon-btn';
        editBtn.type = 'button';
        editBtn.title = '重命名';
        editBtn.innerHTML = icons.edit;
        editBtn.onclick = (e) => {
          e.stopPropagation();
          promptRenameFile(file);
        };

        const delBtn = document.createElement('button');
        delBtn.className = 'glass-icon-btn danger';
        delBtn.type = 'button';
        delBtn.title = '删除';
        delBtn.innerHTML = icons.trash;
        delBtn.onclick = (e) => {
          e.stopPropagation();
          promptBatchDelete([entry]);
        };

        iconGroup.appendChild(moveBtn);
        iconGroup.appendChild(editBtn);
        iconGroup.appendChild(delBtn);

        top.appendChild(meta);
        top.appendChild(iconGroup);

        const bottom = document.createElement('div');
        bottom.className = 'overlay-bottom';

        const pills = document.createElement('div');
        pills.className = 'overlay-pills';

        const urlBtn = document.createElement('button');
        urlBtn.className = 'glass-pill-btn';
        urlBtn.type = 'button';
        urlBtn.innerHTML = icons.copy + '<span>复制链接</span>';
        urlBtn.onclick = (e) => {
          e.stopPropagation();
          copyToClipboard(publicUrl, urlBtn, '复制链接');
        };

        const mdText = file.isImage
          ? '![' + file.name + '](' + publicUrl + ')'
          : '[' + file.name + '](' + publicUrl + ')';
        const mdBtn = document.createElement('button');
        mdBtn.className = 'glass-pill-btn';
        mdBtn.type = 'button';
        mdBtn.innerHTML = icons.copy + '<span>Markdown</span>';
        mdBtn.onclick = (e) => {
          e.stopPropagation();
          copyToClipboard(mdText, mdBtn, 'Markdown');
        };

        pills.appendChild(urlBtn);
        pills.appendChild(mdBtn);
        bottom.appendChild(pills);

        overlay.appendChild(top);
        overlay.appendChild(bottom);

        tile.appendChild(overlay);
        grid.appendChild(tile);
      });

      el.albumContainer.appendChild(grid);
    }

    // Dialog Management
    let activeInputHandler = null;
    let activeConfirmHandler = null;
    let activeMoveItems = [];
    let moveBrowsePrefix = '';

    function closeDialogs() {
      el.dialogOverlay.classList.remove('open');
      el.inputDialog.classList.remove('open');
      el.moveDialog.classList.remove('open');
      el.confirmDialog.classList.remove('open');
      activeInputHandler = null;
      activeConfirmHandler = null;
      activeMoveItems = [];
    }

    function openInputDialog({ title, initialValue, selectStem = false, onSubmit }) {
      closeDialogs();
      el.inputDialogTitle.textContent = title;
      el.inputDialogField.value = initialValue || '';
      el.dialogOverlay.classList.add('open');
      el.inputDialog.classList.add('open');
      activeInputHandler = onSubmit;
      setTimeout(() => {
        el.inputDialogField.focus();
        if (selectStem && initialValue) {
          const dot = initialValue.lastIndexOf('.');
          el.inputDialogField.setSelectionRange(0, dot > 0 ? dot : initialValue.length);
        } else {
          el.inputDialogField.select();
        }
      }, 20);
    }

    function renderMoveBreadcrumbs() {
      el.moveBreadcrumbs.innerHTML = '';
      const segments = moveBrowsePrefix ? moveBrowsePrefix.replace(/\\/+$/, '').split('/') : [];

      const root = document.createElement('span');
      root.className = 'move-crumb' + (segments.length === 0 ? ' current' : '');
      root.textContent = '根目录';
      root.onclick = () => {
        if (segments.length > 0) loadMoveFolderLevel('');
      };
      el.moveBreadcrumbs.appendChild(root);

      let accum = '';
      segments.forEach((seg, idx) => {
        accum += seg + '/';
        const sep = document.createElement('span');
        sep.className = 'crumb-sep';
        sep.textContent = '/';
        el.moveBreadcrumbs.appendChild(sep);

        const isLast = idx === segments.length - 1;
        const item = document.createElement('span');
        item.className = 'move-crumb' + (isLast ? ' current' : '');
        item.textContent = seg;
        const target = accum;
        item.onclick = () => {
          if (!isLast) loadMoveFolderLevel(target);
        };
        el.moveBreadcrumbs.appendChild(item);
      });
    }

    async function loadMoveFolderLevel(prefix) {
      moveBrowsePrefix = prefix;
      renderMoveBreadcrumbs();
      el.folderPickerList.innerHTML = '<div class="folder-picker-empty">读取中…</div>';

      try {
        const res = await fetch('/api/folders?prefix=' + encodeURIComponent(prefix));
        const data = await res.json();
        const folders = Array.isArray(data.folders) ? data.folders : [];
        const movingFolderPrefixes = activeMoveItems.filter(i => i.type === 'folder').map(i => i.path);
        const visibleFolders = folders.filter(f => !movingFolderPrefixes.some(mp => f.prefix.startsWith(mp)));

        el.folderPickerList.innerHTML = '';
        if (visibleFolders.length === 0) {
          el.folderPickerList.innerHTML = '<div class="folder-picker-empty">无子文件夹</div>';
          return;
        }

        visibleFolders.forEach(folder => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'folder-picker-option';
          btn.innerHTML =
            '<span class="folder-picker-option-left">' + icons.folder + '<span>' + escapeHtmlText(folder.name) + '</span></span>' +
            '<span style="color:var(--muted);font-size:12px">进入 ›</span>';
          btn.onclick = () => loadMoveFolderLevel(folder.prefix);
          el.folderPickerList.appendChild(btn);
        });
      } catch {
        el.folderPickerList.innerHTML = '<div class="folder-picker-empty">读取目录失败</div>';
      }
    }

    function escapeHtmlText(s) {
      return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    async function openMoveDialog(items) {
      closeDialogs();
      activeMoveItems = items;
      el.moveDialogTitle.textContent = items.length === 1
        ? '移动“' + items[0].name + '”'
        : '移动 ' + items.length + ' 个项目';
      el.dialogOverlay.classList.add('open');
      el.moveDialog.classList.add('open');
      await loadMoveFolderLevel('');
    }

    function openConfirmDialog({ title, desc, onConfirm }) {
      closeDialogs();
      el.confirmDialogTitle.textContent = title;
      el.confirmDialogDesc.textContent = desc;
      el.dialogOverlay.classList.add('open');
      el.confirmDialog.classList.add('open');
      activeConfirmHandler = onConfirm;
    }

    el.dialogOverlay.onclick = closeDialogs;
    el.inputDialogClose.onclick = closeDialogs;
    el.inputDialogCancel.onclick = closeDialogs;
    el.moveDialogClose.onclick = closeDialogs;
    el.moveDialogCancel.onclick = closeDialogs;
    el.confirmDialogClose.onclick = closeDialogs;
    el.confirmDialogCancel.onclick = closeDialogs;

    el.inputDialogForm.onsubmit = async (e) => {
      e.preventDefault();
      if (activeInputHandler) {
        await activeInputHandler(el.inputDialogField.value.trim());
      }
    };

    el.moveDialogForm.onsubmit = async (e) => {
      e.preventDefault();
      if (activeMoveItems.length === 0) return;
      const targetFolder = moveBrowsePrefix.replace(/^\\/+|\\/+$/g, '');
      el.moveDialogSubmit.disabled = true;
      el.moveDialogSubmit.textContent = '正在移动…';
      try {
        const res = await fetch('/api/move', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            items: activeMoveItems.map(i => ({ type: i.type, path: i.path })),
            targetFolder,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || '移动失败');
        closeDialogs();
        await loadDirectory(state.prefix);
        showNotice('已移动', 'success');
      } catch (err) {
        showNotice(err.message, 'error');
      } finally {
        el.moveDialogSubmit.disabled = false;
        el.moveDialogSubmit.textContent = '移动到此处';
      }
    };

    el.confirmDialogSubmit.onclick = async () => {
      if (activeConfirmHandler) {
        await activeConfirmHandler();
      }
    };
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        closeLightbox();
        closeDialogs();
      }
    });

    // Actions
    el.newFolderBtn.onclick = () => {
      openInputDialog({
        title: '新建文件夹',
        initialValue: '',
        onSubmit: async (val) => {
          if (!val) return;
          try {
            const fullPath = state.prefix + val.replace(/^\\/+/, '');
            const res = await fetch('/api/folder', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ path: fullPath }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '创建失败');
            closeDialogs();
            await loadDirectory(state.prefix);
          } catch (err) {
            showNotice(err.message, 'error');
          }
        },
      });
    };

    function promptRenameFile(file) {
      openInputDialog({
        title: '重命名',
        initialValue: file.name,
        selectStem: true,
        onSubmit: async (val) => {
          if (!val || val === file.name) {
            closeDialogs();
            return;
          }
          const newPath = val.includes('/') ? val.replace(/^\\/+/, '') : state.prefix + val;
          try {
            const res = await fetch('/api/rename', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'file', oldPath: file.key, newPath }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '重命名失败');
            closeDialogs();
            await loadDirectory(state.prefix);
          } catch (err) {
            showNotice(err.message, 'error');
          }
        },
      });
    }

    function promptRenameFolder(folder) {
      openInputDialog({
        title: '重命名文件夹',
        initialValue: folder.name,
        onSubmit: async (val) => {
          if (!val || val === folder.name) {
            closeDialogs();
            return;
          }
          const clean = val.replace(/^\\/+|\\/+$/g, '');
          const newPath = clean.includes('/') ? clean : state.prefix + clean;
          try {
            const res = await fetch('/api/rename', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ type: 'folder', oldPath: folder.prefix, newPath }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '重命名失败');
            closeDialogs();
            await loadDirectory(state.prefix);
          } catch (err) {
            showNotice(err.message, 'error');
          }
        },
      });
    }

    function promptBatchDelete(items) {
      const isSingle = items.length === 1;
      const single = items[0];
      openConfirmDialog({
        title: isSingle ? (single.type === 'folder' ? '删除文件夹？' : '删除文件？') : '删除 ' + items.length + ' 个项目？',
        desc: isSingle
          ? (single.type === 'folder' ? '将永久删除“' + single.name + '”及其包含的所有文件。' : '将永久删除“' + single.name + '”。')
          : '所选文件与文件夹将被永久删除。',
        onConfirm: async () => {
          try {
            const res = await fetch('/api/delete', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ items: items.map(i => ({ type: i.type, path: i.path })) }),
            });
            const data = await res.json();
            if (!res.ok) throw new Error(data.error || '删除失败');
            closeDialogs();
            await loadDirectory(state.prefix);
          } catch (err) {
            showNotice(err.message, 'error');
          }
        },
      });
    }

    async function uploadFiles(fileList) {
      const files = Array.from(fileList || []);
      if (files.length === 0) return;

      showNotice('正在上传 ' + files.length + ' 个文件…', 'info', false);
      let failed = 0;

      for (const file of files) {
        try {
          const form = new FormData();
          form.append('file', file);
          form.append('folder', state.prefix);
          const res = await fetch('/api/upload', { method: 'POST', body: form });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || '上传失败');
        } catch (err) {
          failed++;
          showNotice(file.name + ': ' + err.message, 'error');
        }
      }

      await loadDirectory(state.prefix);
      if (failed === 0) {
        showNotice('已上传 ' + files.length + ' 个文件', 'success');
      }
    }

    el.uploadBtn.onclick = () => el.fileInput.click();
    el.fileInput.onchange = () => {
      uploadFiles(el.fileInput.files);
      el.fileInput.value = '';
    };
    el.searchInput.oninput = () => {
      state.query = el.searchInput.value.trim();
      render();
      updateSelectionUI();
    };

    window.addEventListener('dragover', (e) => {
      e.preventDefault();
    });
    window.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
        uploadFiles(e.dataTransfer.files);
      }
    });
    window.addEventListener('paste', (e) => {
      if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
        return;
      }
      const files = e.clipboardData && e.clipboardData.files;
      if (files && files.length > 0) {
        uploadFiles(files);
      }
    });

    const initialHash = window.location.hash ? decodeURIComponent(window.location.hash.slice(1)) : '';
    loadDirectory(initialHash);
  </script>
</body>
</html>`;
}
