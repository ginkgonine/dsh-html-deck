import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, isAbsolute, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildInjectedBridge, injectBridgeIntoHtml } from './editor-bridge.js';
import { createHtmlDeckSkillProvider } from './skill-provider.js';
import { DeckError, DeckStore, DEFAULT_STATE_FILE } from './store.js';

function hashContent(text) {
  return createHash('sha256').update(String(text)).digest('hex').slice(0, 16);
}

const MAX_BACKUPS_PER_DECK = 5;
const QUICKSTART_PATH = fileURLToPath(new URL('./demo/quickstart.html', import.meta.url));
const BUNDLED_ASSETS_DIR = fileURLToPath(new URL('./assets/', import.meta.url));

export const name = 'html-deck';
export const inject = ['webServer', 'connection', 'tools', 'sessionController', 'workspaceRegistry'];

const API_ROUTE = '/api/html-deck';
const VIEW_PREFIX = '/api/html-deck/view/';
const MEDIA_PREFIX = '/api/html-deck/media/';
const ASSETS_PREFIX = '/api/html-deck/assets/';

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.htm': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.bmp': 'image/bmp',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
};

const IMAGE_EXTS = new Set(['.png', '.jpg', '.jpeg', '.webp', '.gif', '.bmp', '.svg']);

function mimeFor(filePath) {
  return MIME_TYPES[extname(filePath).toLowerCase()] || 'application/octet-stream';
}

function isInside(baseDir, targetPath) {
  const rel = relative(resolve(baseDir), resolve(targetPath));
  return rel === '' || (!rel.startsWith('..') && !isAbsolute(rel));
}

function sendJson(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

export function failure(error) {
  return {
    ok: false,
    error: {
      code: error?.code || 'INTERNAL_ERROR',
      message: error?.message || 'Operation failed.',
      ...(error?.details || {}),
    },
  };
}

async function listLocalImages(rootDir, subpath = '', query = '', limit = 300) {
  const base = resolve(rootDir);
  const startDir = subpath ? resolve(base, subpath) : base;
  if (!isInside(base, startDir)) {
    throw new DeckError('FORBIDDEN_PATH', 'Subpath escapes media source root.', 403);
  }
  const q = String(query || '').trim().toLowerCase();
  const items = [];
  async function walk(dir, depth) {
    if (items.length >= limit || depth > 4) return;
    const entries = await readdir(dir, { withFileTypes: true });
    entries.sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
    for (const entry of entries) {
      if (items.length >= limit) break;
      if (entry.name.startsWith('.')) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) {
        await walk(full, depth + 1);
      } else if (entry.isFile() && IMAGE_EXTS.has(extname(entry.name).toLowerCase())) {
        const relPath = relative(base, full).split('\\').join('/');
        if (q && !entry.name.toLowerCase().includes(q) && !relPath.toLowerCase().includes(q)) continue;
        items.push({ name: entry.name, relPath });
      }
    }
  }
  await walk(startDir, 0);
  return items;
}

async function listRemoteImages(baseUrl, subpath = '', query = '', limit = 300) {
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const params = new URLSearchParams();
  if (subpath) params.set('path', subpath);
  if (query) params.set('q', query);
  params.set('limit', String(limit));
  const qs = params.toString();
  const listUrl = `${cleanBase}/api/list${qs ? `?${qs}` : ''}`;
  const resp = await fetch(listUrl, { signal: AbortSignal.timeout(8000) });
  if (!resp.ok) {
    throw new DeckError('REMOTE_ERROR', `Remote media source returned HTTP ${resp.status}.`, 502);
  }
  const q = String(query || '').trim().toLowerCase();
  const ct = String(resp.headers.get('content-type') || '');
  if (ct.includes('application/json')) {
    const json = await resp.json();
    const rawItems = Array.isArray(json) ? json : Array.isArray(json.images) ? json.images : Array.isArray(json.items) ? json.items : [];
    const mapped = rawItems.map((item) => {
      if (typeof item === 'string') {
        const relPath = item.replace(/^\/+/, '');
        return { name: relPath.split('/').pop(), relPath };
      }
      const relPath = String(item.relPath || item.path || item.url || item.name || '').replace(/^\/+/, '');
      return {
        name: String(item.name || relPath.split('/').pop() || relPath),
        relPath,
        label: item.label ? String(item.label) : undefined,
      };
    });
    const filtered = q
      ? mapped.filter((it) => it.name.toLowerCase().includes(q) || it.relPath.toLowerCase().includes(q) || (it.label && it.label.toLowerCase().includes(q)))
      : mapped;
    return filtered.slice(0, limit);
  }
  // Fallback: scrape <a href="..."> image links from a simple directory listing HTML
  const text = await resp.text();
  const matches = [...text.matchAll(/href=["']([^"']+)["']/gi)];
  const items = [];
  for (const m of matches) {
    if (items.length >= limit) break;
    const href = m[1];
    if (IMAGE_EXTS.has(extname(href.split('?')[0]).toLowerCase())) {
      const relPath = href.replace(/^\/+/, '');
      const name = decodeURIComponent(relPath.split('/').pop() || relPath);
      if (q && !name.toLowerCase().includes(q) && !relPath.toLowerCase().includes(q)) continue;
      items.push({ name, relPath });
    }
  }
  return items;
}

const DEFAULT_HTML_TEMPLATE = (title) => `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${title}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; max-width: 1080px; margin: 0 auto; padding: 32px 24px 80px; color: #1e293b; background: #f8fafc; line-height: 1.65; }
    section { background: #fff; border: 1px solid #e2e8f0; border-radius: 14px; padding: 24px 28px; margin-bottom: 24px; box-shadow: 0 2px 10px rgba(15, 23, 42, 0.04); }
    h1 { margin: 0 0 8px; font-size: 28px; }
    h2 { margin: 0 0 14px; font-size: 20px; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px; }
  </style>
</head>
<body>
  <section id="overview">
    <h1>${title}</h1>
    <p>点击任意文字可直接编辑，或选中任意块点击「✨ AI改这里」让 DSH Agent 帮你扩写、精简或生成对比图。</p>
  </section>
</body>
</html>
`;

export class DeckOperations {
  constructor(store, { sessionController, workspaceRegistry, defaultCwd = process.cwd() } = {}) {
    this.store = store;
    this.sessionController = sessionController;
    this.workspaceRegistry = workspaceRegistry;
    this.defaultCwd = defaultCwd;
    this.lastEvent = null;
    this.sessionQuotes = new Map();
    this.hashCache = new Map();
    this.backupDir = join(dirname(store.stateFile), 'backups');
  }

  async _statAndHash(filePath) {
    const info = await stat(filePath);
    const cached = this.hashCache.get(filePath);
    if (cached && cached.mtimeMs === info.mtimeMs && cached.size === info.size) {
      return { mtimeMs: info.mtimeMs, size: info.size, contentHash: cached.contentHash };
    }
    const html = await readFile(filePath, 'utf8');
    const contentHash = hashContent(html);
    this.hashCache.set(filePath, { mtimeMs: info.mtimeMs, size: info.size, contentHash });
    return { mtimeMs: info.mtimeMs, size: info.size, contentHash };
  }

  async _createBackup(deckId, html) {
    if (!html) return null;
    try {
      const dir = join(this.backupDir, deckId.replace(/[^a-zA-Z0-9._-]/g, '_'));
      await mkdir(dir, { recursive: true });
      const ts = Date.now();
      const file = join(dir, `${ts}.html`);
      await writeFile(file, html, 'utf8');
      const entries = (await readdir(dir)).filter((f) => f.endsWith('.html')).sort();
      while (entries.length > MAX_BACKUPS_PER_DECK) {
        const oldest = entries.shift();
        await rm(join(dir, oldest), { force: true }).catch(() => {});
      }
      return { id: `${ts}`, file, createdAt: ts };
    } catch {
      return null;
    }
  }

  async _listBackups(deckId) {
    const dir = join(this.backupDir, deckId.replace(/[^a-zA-Z0-9._-]/g, '_'));
    try {
      const entries = (await readdir(dir)).filter((f) => f.endsWith('.html')).sort().reverse();
      return entries.map((f) => ({ id: f.replace(/\.html$/, ''), createdAt: Number(f.replace(/\.html$/, '')) || 0 }));
    } catch {
      return [];
    }
  }

  async execute(input = {}, signal = new AbortController().signal, context = {}) {
    if (!input || typeof input !== 'object' || typeof input.action !== 'string') {
      throw new DeckError('INVALID_INPUT', 'Missing action.');
    }
    if (signal.aborted) throw new DeckError('CANCELLED', 'Operation cancelled.', 409);

    switch (input.action) {
      case 'list': {
        const snap = await this.store.snapshot();
        const workspaces = this.workspaceRegistry
          ? this.workspaceRegistry.list().map(({ id, title, path }) => ({ id, title, path }))
          : [];
        return { ok: true, ...snap, workspaces, lastEvent: this.lastEvent };
      }

      case 'scan_html': {
        const roots = input.dir
          ? [resolve(String(input.dir))]
          : (this.workspaceRegistry ? this.workspaceRegistry.list().map((w) => w.path) : [this.defaultCwd]);
        const found = [];
        const seen = new Set();
        async function walk(dir, depth) {
          if (depth > 3 || found.length >= 60) return;
          let entries;
          try { entries = await readdir(dir, { withFileTypes: true }); } catch { return; }
          for (const entry of entries) {
            if (found.length >= 60) break;
            if (entry.name.startsWith('.') || entry.name === 'node_modules' || entry.name === '__pycache__' || entry.name === 'dist' || entry.name === 'build') continue;
            const full = join(dir, entry.name);
            if (entry.isDirectory()) {
              await walk(full, depth + 1);
            } else if (entry.isFile() && full !== QUICKSTART_PATH && /\.html?$/i.test(entry.name) && !seen.has(full)) {
              seen.add(full);
              try {
                const info = await stat(full);
                found.push({ filePath: full, name: entry.name, mtimeMs: info.mtimeMs });
              } catch {}
            }
          }
        }
        for (const r of roots) await walk(r, 0);
        found.sort((a, b) => b.mtimeMs - a.mtimeMs);
        return { ok: true, files: found.slice(0, 30) };
      }

      case 'create_quickstart': {
        // Treat the packaged page as read-only. Each copy gets a separate asset root, even on concurrent opens.
        const html = await readFile(QUICKSTART_PATH, 'utf8');
        const filePath = join(dirname(this.store.stateFile), 'practice', randomUUID(), 'quickstart.html');
        const base = '上手指南 · 海岸慢车';
        const titles = new Set((await this.store.snapshot()).decks.map((deck) => deck.title));
        let title = base;
        for (let n = 2; titles.has(title); n++) title = `${base} (${n})`;
        return this.execute({ action: 'register_deck', title, filePath, html, sessionId: input.sessionId }, signal, context);
      }

      case 'register_deck': {
        const filePath = String(input.filePath || '').trim();
        if (resolve(filePath) === QUICKSTART_PATH) {
          if (input.html !== undefined) throw new DeckError('INVALID_INPUT', 'The bundled guide is read-only. Create a practice copy first.');
          return this.execute({ action: 'create_quickstart', sessionId: input.sessionId }, signal, context);
        }
        if (!filePath || !isAbsolute(filePath)) {
          throw new DeckError('INVALID_INPUT', 'filePath must be an absolute path.');
        }
        const title = String(input.title || '').trim() || filePath.split('/').pop().replace(/\.html?$/i, '');
        if (input.html !== undefined) {
          await mkdir(dirname(filePath), { recursive: true });
          const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
          await writeFile(tmp, String(input.html), 'utf8');
          await rename(tmp, filePath);
        } else {
          try {
            await stat(filePath);
          } catch (err) {
            if (err?.code === 'ENOENT' && input.createIfMissing) {
              await mkdir(dirname(filePath), { recursive: true });
              await writeFile(filePath, DEFAULT_HTML_TEMPLATE(title), 'utf8');
            } else {
              throw new DeckError('FILE_NOT_FOUND', `HTML file does not exist: ${filePath}`, 404);
            }
          }
        }
        const boundSessionId = input.sessionId || context.sessionId || undefined;
        const deck = await this.store.upsertDeck({
          id: input.id,
          title,
          filePath,
          sessionId: boundSessionId,
          mediaSourceIds: input.mediaSourceIds,
        });
        if (context.fromAgent) {
          this.lastEvent = {
            id: randomUUID(),
            type: 'deck_registered',
            deckId: deck.id,
            title: deck.title,
            sessionId: boundSessionId || null,
            at: Date.now(),
          };
        }
        return { ok: true, deck, viewUrl: `${VIEW_PREFIX}${encodeURIComponent(deck.id)}/` };
      }

      case 'read_deck': {
        const deck = await this.store.getDeck(input.id);
        const [html, info] = await Promise.all([readFile(deck.filePath, 'utf8'), stat(deck.filePath)]);
        return {
          ok: true,
          deck,
          mtimeMs: info.mtimeMs,
          contentHash: hashContent(html),
          html: input.includeHtml ? html : undefined,
          length: html.length,
        };
      }

      case 'check_mtime': {
        const deck = await this.store.getDeck(input.id);
        const { mtimeMs, contentHash } = await this._statAndHash(deck.filePath);
        return { ok: true, id: deck.id, mtimeMs, contentHash };
      }

      case 'save_deck': {
        const deck = await this.store.getDeck(input.id);
        if (typeof input.html !== 'string' || !input.html.trim()) {
          throw new DeckError('INVALID_INPUT', 'html content must be a non-empty string.');
        }
        let prevHtml = '';
        let diskInfo = null;
        let diskHash = '';
        try {
          [prevHtml, diskInfo] = await Promise.all([readFile(deck.filePath, 'utf8'), stat(deck.filePath)]);
          diskHash = hashContent(prevHtml);
        } catch (err) {
          if (err?.code !== 'ENOENT') throw err;
        }
        if (!input.force && diskInfo) {
          const hashChanged = Boolean(input.baseHash && diskHash && input.baseHash !== diskHash);
          const mtimeChanged = Boolean(!input.baseHash && input.baseMtimeMs && diskInfo.mtimeMs > Number(input.baseMtimeMs) + 50);
          if (hashChanged || mtimeChanged) {
            throw new DeckError(
              'CONFLICT',
              '磁盘上的 HTML 已被外部（如 AI Agent）更新，请确认覆盖或刷新。',
              409,
              { diskMtimeMs: diskInfo.mtimeMs, diskHash },
            );
          }
        }
        if (prevHtml && prevHtml !== input.html) {
          await this._createBackup(deck.id, prevHtml);
        }
        const tmp = `${deck.filePath}.${process.pid}.${Date.now()}.tmp`;
        await writeFile(tmp, input.html, 'utf8');
        await rename(tmp, deck.filePath);
        const info = await stat(deck.filePath);
        const updated = await this.store.upsertDeck({ id: deck.id, filePath: deck.filePath });
        return { ok: true, deck: updated, mtimeMs: info.mtimeMs, contentHash: hashContent(input.html) };
      }

      case 'list_backups': {
        const deck = await this.store.getDeck(input.id);
        return { ok: true, id: deck.id, backups: await this._listBackups(deck.id) };
      }

      case 'restore_backup': {
        const deck = await this.store.getDeck(input.id);
        const backupId = String(input.backupId || '').replace(/[^0-9]/g, '');
        if (!backupId) throw new DeckError('INVALID_INPUT', 'backupId is required.');
        const backupPath = join(this.backupDir, deck.id.replace(/[^a-zA-Z0-9._-]/g, '_'), `${backupId}.html`);
        const backupHtml = await readFile(backupPath, 'utf8');
        try {
          const currentHtml = await readFile(deck.filePath, 'utf8');
          if (currentHtml !== backupHtml) await this._createBackup(deck.id, currentHtml);
        } catch {}
        const tmp = `${deck.filePath}.${process.pid}.${Date.now()}.tmp`;
        await writeFile(tmp, backupHtml, 'utf8');
        await rename(tmp, deck.filePath);
        const info = await stat(deck.filePath);
        return { ok: true, id: deck.id, mtimeMs: info.mtimeMs, contentHash: hashContent(backupHtml) };
      }

      case 'delete_deck':
        return { ok: true, ...(await this.store.deleteDeck(input.id)) };

      case 'add_media_source': {
        const source = await this.store.upsertMediaSource({
          id: input.id,
          name: input.name,
          kind: input.kind,
          pathOrUrl: input.pathOrUrl,
          galleryUrl: input.galleryUrl,
        });
        return { ok: true, mediaSource: source };
      }

      case 'delete_media_source':
        return { ok: true, ...(await this.store.deleteMediaSource(input.id)) };

      case 'add_snippet': {
        const snippet = await this.store.upsertSnippet({
          id: input.id,
          name: input.name,
          category: input.category,
          html: input.html,
          css: input.css,
        });
        return { ok: true, snippet };
      }

      case 'delete_snippet':
        return { ok: true, ...(await this.store.deleteSnippet(input.id)) };

      case 'list_media': {
        const src = await this.store.getMediaSource(input.sourceId);
        const subpath = String(input.subpath || '').trim();
        const query = String(input.query || '').trim();
        const limit = Math.min(500, Math.max(1, Number(input.limit) || 200));
        const items = src.kind === 'local'
          ? await listLocalImages(src.pathOrUrl, subpath, query, limit)
          : await listRemoteImages(src.pathOrUrl, subpath, query, limit);
        const encodedId = encodeURIComponent(src.id);
        const enriched = items.map((item) => ({
          ...item,
          url: `${MEDIA_PREFIX}${encodedId}/${item.relPath.split('/').map(encodeURIComponent).join('/')}`,
        }));
        return { ok: true, source: src, items: enriched };
      }

      case 'set_quotes': {
        const key = String(input.sessionId || context.sessionId || 'default');
        const list = Array.isArray(input.quotes)
          ? input.quotes.slice(0, 30).map((q) => ({
              num: q.num,
              label: q.label,
              filePath: q.filePath,
              selector: q.selector,
              sectionTitle: q.sectionTitle || undefined,
              outerHTML: q.outerHTML,
            }))
          : [];
        this.sessionQuotes.set(key, list);
        return { ok: true, sessionId: key, count: list.length };
      }

      case 'get_quotes': {
        const key = String(input.sessionId || context.sessionId || 'default');
        const quotes = this.sessionQuotes.get(key) || [];
        return { ok: true, quotes };
      }

      case 'ask_ai_edit':
        return this.askAiEdit(input, signal);

      default:
        throw new DeckError('UNKNOWN_ACTION', `Unsupported action "${input.action}".`);
    }
  }

  async askAiEdit(input, signal) {
    if (!this.sessionController) {
      throw new DeckError('NO_SESSION_CONTROLLER', 'Session controller is not available.', 500);
    }
    const deck = await this.store.getDeck(input.id);
    const instruction = String(input.instruction || '').trim();
    if (!instruction) throw new DeckError('INVALID_INPUT', 'instruction is required.');

    let sessionId = input.sessionId || deck.sessionId;
    if (!sessionId || input.newSession) {
      const cwd = input.cwd || dirname(deck.filePath) || this.defaultCwd;
      const workspace = input.workspaceId
        ? this.workspaceRegistry?.get(input.workspaceId)
        : await this.workspaceRegistry?.resolveByPath(cwd);
      const created = await this.sessionController.create(workspace ? { workspaceId: workspace.id } : { cwd });
      sessionId = created.sessionId;
      await this.store.upsertDeck({ id: deck.id, filePath: deck.filePath, sessionId });
    }

    const selection = input.selection || null;
    const promptLines = [
      `请直接修改本地 HTML 汇报文件：${deck.filePath}`,
      '',
      `用户修改要求：${instruction}`,
      '',
    ];
    if (selection) {
      promptLines.push('【目标局部定位】请只修改下面选中的区域，不要改动页面其他无关内容，避免重写整篇文档或增加多余废话：');
      if (selection.sectionTitle) promptLines.push(`- 所在章节：${selection.sectionTitle}`);
      if (selection.selector) promptLines.push(`- CSS 选择器：\`${selection.selector}\``);
      if (selection.outerHTML) {
        promptLines.push('- 选中元素当前 HTML：');
        promptLines.push('```html');
        promptLines.push(String(selection.outerHTML).slice(0, 8000));
        promptLines.push('```');
      }
    } else {
      promptLines.push('请直接编辑该 HTML 文件，保持原有页面风格简洁、重点突出。');
    }
    promptLines.push('', '修改完成并保存文件后，前端预览会自动热刷新。');

    await this.sessionController.prompt({
      sessionId,
      requestId: `html-deck-${randomUUID()}`,
      mode: 'queue',
      content: [{ type: 'text', text: promptLines.join('\n') }],
    }, signal);

    return { ok: true, sessionId, deckId: deck.id };
  }
}

export function createApiHandler(connection, operations) {
  return async (req, res) => {
    const rejection = connection.requestRejection(req);
    if (rejection !== undefined) {
      sendJson(res, rejection, failure(new DeckError('UNAUTHORIZED', 'Request is not authorized.', rejection)));
      return;
    }
    try {
      if (req.method === 'GET') {
        sendJson(res, 200, await operations.execute({ action: 'list' }));
        return;
      }
      if (req.method !== 'POST') {
        res.setHeader('Allow', 'GET, POST');
        throw new DeckError('METHOD_NOT_ALLOWED', 'Use GET or POST.', 405);
      }
      const chunks = [];
      let bytes = 0;
      for await (const chunk of req) {
        const buf = Buffer.from(chunk);
        bytes += buf.length;
        if (bytes > 20 * 1024 * 1024) {
          throw new DeckError('BODY_TOO_LARGE', 'Request body exceeds 20 MB.', 413);
        }
        chunks.push(buf);
      }
      let payload;
      try {
        payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        throw new DeckError('INVALID_JSON', 'Request body must be valid JSON.');
      }
      sendJson(res, 200, await operations.execute(payload));
    } catch (err) {
      sendJson(res, err?.status || 500, failure(err));
    }
  };
}

export function createViewHandler(connection, store) {
  return async (req, res) => {
    const rejection = connection.requestRejection(req);
    if (rejection !== undefined) {
      res.writeHead(rejection);
      res.end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end();
      return;
    }
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const rest = url.pathname.slice(VIEW_PREFIX.length);
      const slash = rest.indexOf('/');
      const rawId = slash === -1 ? rest : rest.slice(0, slash);
      const subPath = slash === -1 ? '' : rest.slice(slash + 1);
      if (!rawId) {
        res.writeHead(404);
        res.end('Missing deck id');
        return;
      }
      const deckId = decodeURIComponent(rawId);
      const deck = await store.getDeck(deckId);
      const deckDir = dirname(deck.filePath);

      if (!subPath || subPath === '') {
        if (slash === -1) {
          res.writeHead(302, { Location: `${VIEW_PREFIX}${encodeURIComponent(deckId)}/${url.search}` });
          res.end();
          return;
        }
        const rawHtml = await readFile(deck.filePath, 'utf8');
        const standalone = url.searchParams.get('raw') === '1';
        const editMode = url.searchParams.get('edit') === '1';
        const output = standalone ? rawHtml : injectBridgeIntoHtml(rawHtml, { deckId, editMode });
        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
        res.end(req.method === 'HEAD' ? undefined : output);
        return;
      }

      const decodedSub = subPath.split('/').map(decodeURIComponent).join('/');
      const target = resolve(deckDir, decodedSub);
      if (!isInside(deckDir, target)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await readFile(target);
      res.writeHead(200, { 'Content-Type': mimeFor(target), 'Cache-Control': 'public, max-age=60' });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) {
      res.writeHead(err?.status || (err?.code === 'ENOENT' ? 404 : 500));
      res.end(err?.message || 'Error');
    }
  };
}

export function createMediaHandler(connection, store) {
  return async (req, res) => {
    const rejection = connection.requestRejection(req);
    if (rejection !== undefined) {
      res.writeHead(rejection);
      res.end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end();
      return;
    }
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const rest = url.pathname.slice(MEDIA_PREFIX.length);
      const slash = rest.indexOf('/');
      if (slash === -1) {
        res.writeHead(404);
        res.end('Missing media path');
        return;
      }
      const sourceId = decodeURIComponent(rest.slice(0, slash));
      const rawSub = rest.slice(slash + 1);
      const src = await store.getMediaSource(sourceId);

      if (src.kind === 'local') {
        const decodedSub = rawSub.split('/').map(decodeURIComponent).join('/');
        const target = resolve(src.pathOrUrl, decodedSub);
        if (!isInside(src.pathOrUrl, target)) {
          res.writeHead(403);
          res.end('Forbidden');
          return;
        }
        const data = await readFile(target);
        res.writeHead(200, { 'Content-Type': mimeFor(target), 'Cache-Control': 'public, max-age=120' });
        res.end(req.method === 'HEAD' ? undefined : data);
        return;
      }

      // Remote HTTP / Flask reverse proxy (zero copy, no CORS issues)
      const targetUrl = `${src.pathOrUrl.replace(/\/+$/, '')}/${rawSub}${url.search}`;
      const upstream = await fetch(targetUrl, { method: req.method, signal: AbortSignal.timeout(15000) });
      const buf = req.method === 'HEAD' ? null : Buffer.from(await upstream.arrayBuffer());
      res.writeHead(upstream.status, {
        'Content-Type': upstream.headers.get('content-type') || 'application/octet-stream',
        'Cache-Control': 'public, max-age=60',
      });
      res.end(buf || undefined);
    } catch (err) {
      res.writeHead(err?.status || (err?.code === 'ENOENT' ? 404 : 502));
      res.end(err?.message || 'Media proxy error');
    }
  };
}

export function createAssetsHandler(connection, assetsDir = BUNDLED_ASSETS_DIR) {
  return async (req, res) => {
    const rejection = connection.requestRejection(req);
    if (rejection !== undefined) {
      res.writeHead(rejection);
      res.end();
      return;
    }
    if (req.method !== 'GET' && req.method !== 'HEAD') {
      res.writeHead(405, { Allow: 'GET, HEAD' });
      res.end();
      return;
    }
    try {
      const url = new URL(req.url || '/', 'http://localhost');
      const rawSub = url.pathname.slice(ASSETS_PREFIX.length);
      if (!rawSub) {
        res.writeHead(404);
        res.end('Missing asset path');
        return;
      }
      const decodedSub = rawSub.split('/').map(decodeURIComponent).join('/');
      const target = resolve(assetsDir, decodedSub);
      if (!isInside(assetsDir, target)) {
        res.writeHead(403);
        res.end('Forbidden');
        return;
      }
      const data = await readFile(target);
      res.writeHead(200, { 'Content-Type': mimeFor(target), 'Cache-Control': 'public, max-age=3600' });
      res.end(req.method === 'HEAD' ? undefined : data);
    } catch (err) {
      res.writeHead(err?.status || (err?.code === 'ENOENT' ? 404 : 500));
      res.end(err?.message || 'Asset error');
    }
  };
}

export const toolParameters = {
  type: 'object',
  additionalProperties: false,
  required: ['action'],
  properties: {
    action: {
      type: 'string',
      enum: ['list', 'create_quickstart', 'register_deck', 'read_deck', 'save_deck', 'add_media_source', 'list_media', 'get_quotes'],
    },
    id: { type: 'string', description: 'Deck or media source ID.' },
    title: { type: 'string', description: 'Human-readable title of the HTML report.' },
    filePath: { type: 'string', description: 'Absolute path to the .html file on disk.' },
    html: { type: 'string', description: 'Full HTML content to write when creating or saving a deck.' },
    includeHtml: { type: 'boolean', description: 'Include raw HTML in read_deck response.' },
    createIfMissing: { type: 'boolean', description: 'Create a starter HTML file if filePath does not exist.' },
    sourceId: { type: 'string', description: 'Media source ID for list_media.' },
    name: { type: 'string', description: 'Display name for add_media_source.' },
    kind: { type: 'string', enum: ['local', 'remote_http'], description: 'Media source kind.' },
    pathOrUrl: { type: 'string', description: 'Local directory path or remote Flask base URL (e.g. http://127.0.0.1:5050).' },
    galleryUrl: { type: 'string', description: 'Optional browseable Flask gallery URL to jump to for full image lists.' },
    subpath: { type: 'string', description: 'Optional relative subdirectory for list_media.' },
    query: { type: 'string', description: 'Optional filename filter for list_media.' },
    limit: { type: 'number', description: 'Maximum number of images to return from list_media.' },
  },
};

export async function apply(ctx, config = {}) {
  const stateFile = config?.stateFile || DEFAULT_STATE_FILE;
  const store = new DeckStore(stateFile);
  await store.load();
  const operations = new DeckOperations(store, {
    sessionController: ctx.sessionController,
    workspaceRegistry: ctx.workspaceRegistry,
    defaultCwd: config?.cwd || process.cwd(),
  });

  ctx.effect(() => ctx.webServer.register({
    kind: 'exact',
    path: API_ROUTE,
    handler: createApiHandler(ctx.connection, operations),
  }), `dsh-html-deck: ${API_ROUTE}`);

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/api/html-deck/view',
    handler: createViewHandler(ctx.connection, store),
  }), `dsh-html-deck: ${VIEW_PREFIX}`);

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/api/html-deck/media',
    handler: createMediaHandler(ctx.connection, store),
  }), `dsh-html-deck: ${MEDIA_PREFIX}`);

  ctx.effect(() => ctx.webServer.register({
    kind: 'prefix',
    path: '/api/html-deck/assets',
    handler: createAssetsHandler(ctx.connection),
  }), `dsh-html-deck: ${ASSETS_PREFIX}`);

  ctx.effect(() => ctx.tools.register({
    name: 'html_deck',
    description: 'Manage HTML reports and media sources in the DSH HTML Deck right-sidebar editor. Use action="create_quickstart" only when asked to open a new editable copy of the built-in guide. Use action="get_quotes" to look up the current session\'s 【HTML引用1】/【HTML引用2】 snippets (filePath, selector, outerHTML). Use action="register_deck" after creating a new HTML report so it opens in the right sidebar, and action="list_media" for local/Flask images (/api/html-deck/media/<sourceId>/...).',
    parameters: toolParameters,
    output: {
      schema: { type: 'object' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    async execute(args, exec) {
      try {
        const sessionId = exec?.sessionId || exec?.agent?.id || exec?.agentId || undefined;
        return await operations.execute(args, exec?.signal, { fromAgent: true, sessionId });
      } catch (err) {
        return failure(err);
      }
    },
    isConcurrencySafe: (args) => ['list', 'read_deck', 'list_media', 'get_quotes'].includes(args?.action),
  }), 'dsh-html-deck: tool');

  // Optional Skill provider: registers built-in `html-deck` + user custom `~/.dsh/html-deck/skills/*.md`
  // with live fs.watch invalidation, without blocking profiles that omit the skills service.
  if (typeof ctx.inject === 'function') {
    ctx.inject(['skills'], (skillCtx) => {
      skillCtx.effect(
        () => skillCtx.skills.registerProvider(createHtmlDeckSkillProvider({
          userSkillsDir: config?.userSkillsDir,
        })),
        'dsh-html-deck: skills',
      );
    });
  }
}

export { buildInjectedBridge, injectBridgeIntoHtml };
