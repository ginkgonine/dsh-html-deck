import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DeckStore } from './store.js';
import { createHtmlDeckSkillProvider, BUNDLED_SKILL_RANK } from './skill-provider.js';
import {
  DeckOperations,
  createApiHandler,
  createAssetsHandler,
  createMediaHandler,
  createViewHandler,
  injectBridgeIntoHtml,
  toolParameters,
} from './host.js';

function createMockRes() {
  let status = 200;
  let headers = {};
  const chunks = [];
  return {
    setHeader(k, v) { headers[k.toLowerCase()] = v; },
    writeHead(code, hdrs = {}) {
      status = code;
      for (const [k, v] of Object.entries(hdrs)) headers[k.toLowerCase()] = v;
    },
    end(data) {
      if (data !== undefined) chunks.push(Buffer.isBuffer(data) ? data : Buffer.from(String(data)));
    },
    get status() { return status; },
    get headers() { return headers; },
    get body() { return Buffer.concat(chunks); },
    get text() { return Buffer.concat(chunks).toString('utf8'); },
  };
}

const allowAllConnection = { requestRejection: () => undefined };

test('Quickstart: agent and panel get isolated editable copies of the bundled guide', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-html-deck-guide-'));
  try {
    const store = new DeckStore(join(dir, 'state.json'));
    const ops = new DeckOperations(store);
    const original = new URL('./demo/quickstart.html', import.meta.url);
    const html = await readFile(original, 'utf8');
    assert.ok(toolParameters.properties.action.enum.includes('create_quickstart'));
    assert.match(html, /<img[^>]+src="\/api\/html-deck\/assets\/quickstart-cover\.webp"/);
    assert.match(html, /<td>42<\/td>/);
    assert.doesNotMatch(html, /<script[^>]+src=|<link[^>]+href=|<img[^>]+src="https?:/);
    const first = await ops.execute({ action: 'create_quickstart' }, undefined, { fromAgent: true, sessionId: 'a' });
    assert.equal(ops.lastEvent.deckId, first.deck.id);
    assert.equal(first.deck.sessionId, 'a');
    assert.ok(first.deck.filePath.startsWith(join(dir, 'practice') + sep));
    assert.equal(await readFile(first.deck.filePath, 'utf8'), html);
    await ops.execute({ action: 'save_deck', id: first.deck.id, html: '<html><body>练习一</body></html>' });

    const handler = createApiHandler(allowAllConnection, ops);
    const res = createMockRes();
    await handler({ method: 'POST', async *[Symbol.asyncIterator]() {
      yield JSON.stringify({ action: 'create_quickstart', sessionId: 'b' });
    } }, res);
    assert.equal(res.status, 200);
    const { deck } = JSON.parse(res.text);
    assert.equal(deck.sessionId, 'b');
    assert.notEqual(first.deck.filePath, deck.filePath);
    assert.notEqual(first.deck.title, deck.title);
    assert.equal(await readFile(deck.filePath, 'utf8'), html);
    assert.equal(await readFile(original, 'utf8'), html);
    assert.match(await readFile(first.deck.filePath, 'utf8'), /练习一/);
    assert.equal(ops.lastEvent.deckId, first.deck.id, 'panel requests should not trigger another auto-open');
    const viaImport = await ops.execute({ action: 'register_deck', filePath: fileURLToPath(original) });
    assert.notEqual(viaImport.deck.filePath, fileURLToPath(original), 'manual imports should use a copy too');
    assert.equal(await readFile(viaImport.deck.filePath, 'utf8'), html);
    for (const mode of ['?edit=1', '?edit=0', '?raw=1']) {
      const page = createMockRes();
      await createViewHandler(allowAllConnection, store)({ method: 'GET', url: `/api/html-deck/view/${deck.id}/${mode}` }, page);
      assert.equal(page.status, 200);
      const scripts = Array.from(page.text.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g));
      assert.equal(scripts.length, mode === '?raw=1' ? 1 : 2);
      for (const [, js] of scripts) new Function(js);
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('DeckStore + DeckOperations: register, save, mtime, local media, and targeted AI edit', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-html-deck-test-'));
  try {
    const store = new DeckStore(join(dir, 'state.json'));
    const prompts = [];
    const mockSessionController = {
      async create(opts) { return { sessionId: `sess-${opts.workspaceId || 'cwd'}` }; },
      async prompt(payload) { prompts.push(payload); },
    };
    const ops = new DeckOperations(store, {
      sessionController: mockSessionController,
      workspaceRegistry: { list: () => [{ id: 'ws-1', title: 'Demo', path: dir }], get: (id) => (id === 'ws-1' ? { id, path: dir } : undefined) },
      defaultCwd: dir,
    });

    const htmlPath = join(dir, 'report.html');
    const reg = await ops.execute(
      { action: 'register_deck', title: 'Test Report', filePath: htmlPath, createIfMissing: true },
      undefined,
      { fromAgent: true, sessionId: 'chat-opt-1' },
    );
    assert.equal(reg.ok, true);
    assert.equal(reg.deck.title, 'Test Report');
    assert.equal(reg.deck.sessionId, 'chat-opt-1');

    const listed = await ops.execute({ action: 'list' });
    assert.equal(listed.lastEvent?.deckId, reg.deck.id);

    const scanned = await ops.execute({ action: 'scan_html', dir });
    assert.equal(scanned.ok, true);
    assert.ok(scanned.files.some((f) => f.filePath === htmlPath));

    const saved = await ops.execute({ action: 'save_deck', id: reg.deck.id, html: '<!DOCTYPE html><html><body><section><h1>Updated</h1></section></body></html>' });
    assert.equal(saved.ok, true);
    assert.ok(saved.mtimeMs > 0);
    assert.match(await readFile(htmlPath, 'utf8'), /<h1>Updated<\/h1>/);

    // Search is independent of the user's media library. The last name sorts beyond the page size.
    const imageDir = await mkdtemp(join(dir, 'media-'));
    for (const name of ['sample-01.svg', 'sample-02.svg', 'sample-03.svg', 'sample-99.svg']) {
      await writeFile(join(imageDir, name), '<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>');
    }
    const srcRes = await ops.execute({
      action: 'add_media_source', id: 'samples', name: 'Samples', kind: 'local', pathOrUrl: imageDir,
    });
    assert.equal(srcRes.ok, true);

    const mediaList = await ops.execute({ action: 'list_media', sourceId: 'samples', query: 'sample-01' });
    assert.equal(mediaList.ok, true);
    assert.equal(mediaList.items[0].url, '/api/html-deck/media/samples/sample-01.svg');

    const deepSearch = await ops.execute({ action: 'list_media', sourceId: 'samples', query: 'sample-99', limit: 2 });
    assert.equal(deepSearch.ok, true);
    assert.deepEqual(deepSearch.items.map((item) => item.name), ['sample-99.svg']);

    // Save conflict detection (both stale baseMtimeMs and mismatched baseHash) + rolling backup restore
    await assert.rejects(
      () => ops.execute({ action: 'save_deck', id: reg.deck.id, html: '<html><body>stale</body></html>', baseMtimeMs: saved.mtimeMs - 5000 }),
      (err) => err.code === 'CONFLICT' && err.status === 409,
    );
    await assert.rejects(
      () => ops.execute({ action: 'save_deck', id: reg.deck.id, html: '<html><body>stale2</body></html>', baseHash: 'deadbeef00000000' }),
      (err) => err.code === 'CONFLICT' && err.status === 409,
    );
    const forcedSave = await ops.execute({ action: 'save_deck', id: reg.deck.id, html: '<!DOCTYPE html><html><body><section><h1>Forced</h1></section></body></html>', baseHash: 'deadbeef00000000', force: true });
    assert.equal(forcedSave.ok, true);
    assert.ok(forcedSave.contentHash);
    const bks = await ops.execute({ action: 'list_backups', id: reg.deck.id });
    assert.equal(bks.ok, true);
    assert.ok(bks.backups.length >= 1);
    const restored = await ops.execute({ action: 'restore_backup', id: reg.deck.id, backupId: bks.backups[0].id });
    assert.equal(restored.ok, true);
    assert.match(await readFile(htmlPath, 'utf8'), /<h1>Updated<\/h1>/);

    // Targeted AI edit handoff (reuses auto-bound session from register_deck!)
    const aiRes = await ops.execute({
      action: 'ask_ai_edit',
      id: reg.deck.id,
      workspaceId: 'ws-1',
      instruction: '精简这一段',
      selection: {
        selector: 'main > section:nth-of-type(1)',
        sectionTitle: 'Updated',
        outerHTML: '<section><h1>Updated</h1></section>',
      },
    });
    assert.equal(aiRes.ok, true);
    assert.equal(aiRes.sessionId, 'chat-opt-1');
    assert.equal(prompts.length, 1);
    assert.match(prompts[0].content[0].text, /精简这一段/);
    assert.match(prompts[0].content[0].text, /main > section:nth-of-type\(1\)/);

    // Numbered quotes sync & retrieval
    const setQ = await ops.execute({
      action: 'set_quotes',
      sessionId: 'chat-opt-1',
      quotes: [{ num: 1, label: 'HTML引用1', filePath: htmlPath, selector: 'section#sec-1', outerHTML: '<section id="sec-1"></section>' }],
    });
    assert.equal(setQ.ok, true);
    assert.equal(setQ.count, 1);
    const getQ = await ops.execute({ action: 'get_quotes' }, undefined, { sessionId: 'chat-opt-1' });
    assert.equal(getQ.ok, true);
    assert.equal(getQ.quotes[0].label, 'HTML引用1');

    // Strict per-session quote isolation: another session must NOT inherit chat-opt-1 quotes
    const getOtherQ = await ops.execute({ action: 'get_quotes' }, undefined, { sessionId: 'chat-other-2' });
    assert.equal(getOtherQ.ok, true);
    assert.equal(getOtherQ.quotes.length, 0);

    // Snippets (user-saved templates) CRUD
    const addTpl = await ops.execute({
      action: 'add_snippet',
      name: '4图 Badcase 网格',
      html: '<section class="grid"><h2>Badcase</h2></section>',
      css: '.grid { display: grid; }',
    });
    assert.equal(addTpl.ok, true);
    assert.equal(addTpl.snippet.name, '4图 Badcase 网格');
    const afterAdd = await ops.execute({ action: 'list' });
    assert.equal(afterAdd.snippets.length, 1);
    const delTpl = await ops.execute({ action: 'delete_snippet', id: addTpl.snippet.id });
    assert.equal(delTpl.ok, true);
    assert.equal(delTpl.deleted, true);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('View and Media HTTP handlers: bridge injection, local image serving, remote Flask proxy, traversal protection', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'dsh-html-deck-http-'));
  // Start a tiny mock Flask server
  const remoteServer = http.createServer((req, res) => {
    if (req.url.startsWith('/api/list')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ images: [{ name: 'badcase_01.png', relPath: 'exp1/badcase_01.png' }] }));
      return;
    }
    if (req.url === '/exp1/badcase_01.png') {
      res.writeHead(200, { 'Content-Type': 'image/png' });
      res.end(Buffer.from([137, 80, 78, 71]));
      return;
    }
    res.writeHead(404);
    res.end();
  });
  await new Promise((r) => remoteServer.listen(0, '127.0.0.1', r));
  const { port } = remoteServer.address();

  try {
    const store = new DeckStore(join(dir, 'state.json'));
    const htmlPath = join(dir, 'demo.html');
    await writeFile(htmlPath, '<!DOCTYPE html><html><body><section><h1>Hello</h1></section></body></html>', 'utf8');
    const deck = await store.upsertDeck({ id: 'd1', title: 'Demo', filePath: htmlPath });
    const imageDir = await mkdtemp(join(dir, 'gallery-'));
    const sample = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="2" height="2"/>');
    await writeFile(join(imageDir, 'sample.svg'), sample);
    await store.upsertMediaSource({ id: 'samples', name: 'Samples', kind: 'local', pathOrUrl: imageDir });
    await store.upsertMediaSource({ id: 'remote', name: 'Remote Flask', kind: 'remote_http', pathOrUrl: `http://127.0.0.1:${port}` });

    const viewHandler = createViewHandler(allowAllConnection, store);
    const editRes = createMockRes();
    await viewHandler({ method: 'GET', url: `/api/html-deck/view/${deck.id}/?edit=1` }, editRes);
    assert.equal(editRes.status, 200);
    assert.match(editRes.text, /data-dsh-deck-injected="1"/);

    const rawRes = createMockRes();
    await viewHandler({ method: 'GET', url: `/api/html-deck/view/${deck.id}/?raw=1` }, rawRes);
    assert.equal(rawRes.status, 200);
    assert.doesNotMatch(rawRes.text, /data-dsh-deck-injected/);

    const travRes = createMockRes();
    await viewHandler({ method: 'GET', url: `/api/html-deck/view/${deck.id}/..%2F..%2Fetc%2Fpasswd` }, travRes);
    assert.equal(travRes.status, 403);

    // Local media serving
    const mediaHandler = createMediaHandler(allowAllConnection, store);
    const localImgRes = createMockRes();
    await mediaHandler({ method: 'GET', url: '/api/html-deck/media/samples/sample.svg' }, localImgRes);
    assert.equal(localImgRes.status, 200);
    assert.equal(localImgRes.headers['content-type'], 'image/svg+xml');
    assert.deepEqual(localImgRes.body, sample);

    // Bundled static assets route (/api/html-deck/assets/quickstart-cover.webp) + traversal guard
    const assetsHandler = createAssetsHandler(allowAllConnection);
    const assetRes = createMockRes();
    await assetsHandler({ method: 'GET', url: '/api/html-deck/assets/quickstart-cover.webp' }, assetRes);
    assert.equal(assetRes.status, 200);
    assert.equal(assetRes.headers['content-type'], 'image/webp');
    assert.ok(assetRes.body.length > 50000);
    const assetTravRes = createMockRes();
    await assetsHandler({ method: 'GET', url: '/api/html-deck/assets/..%2Fhost.js' }, assetTravRes);
    assert.equal(assetTravRes.status, 403);

    // Quickstart HTML stays slim (references static asset instead of huge inline base64)
    const qsHtml = await readFile(fileURLToPath(new URL('./demo/quickstart.html', import.meta.url)), 'utf8');
    assert.ok(qsHtml.length < 50000, `Expected slim quickstart.html, got ${qsHtml.length} bytes`);
    assert.match(qsHtml, /\/api\/html-deck\/assets\/quickstart-cover\.webp/);

    // Remote Flask proxy + list_media
    const ops = new DeckOperations(store);
    const remoteList = await ops.execute({ action: 'list_media', sourceId: 'remote' });
    assert.equal(remoteList.ok, true);
    assert.equal(remoteList.items[0].url, '/api/html-deck/media/remote/exp1/badcase_01.png');

    const remoteImgRes = createMockRes();
    await mediaHandler({ method: 'GET', url: '/api/html-deck/media/remote/exp1/badcase_01.png' }, remoteImgRes);
    assert.equal(remoteImgRes.status, 200);
    assert.equal(remoteImgRes.headers['content-type'], 'image/png');
    assert.deepEqual([...remoteImgRes.body], [137, 80, 78, 71]);

    // API handler sanity check
    const apiHandler = createApiHandler(allowAllConnection, ops);
    const getRes = createMockRes();
    await apiHandler({ method: 'GET', url: '/api/html-deck' }, getRes);
    assert.equal(getRes.status, 200);
    assert.equal(JSON.parse(getRes.text).decks.length, 1);

    // Bridge injection helper + verify generated inline <script> parses cleanly in both edit and preview modes!
    for (const editMode of [true, false]) {
      const injected = injectBridgeIntoHtml('<html><body>ok</body></html>', { deckId: 'x', editMode });
      assert.match(injected, new RegExp(`"editMode":${editMode}`));
      const scriptMatch = injected.match(/<script data-dsh-deck-injected="1">([\s\S]*?)<\/script>/);
      assert.ok(scriptMatch, 'Injected script tag must exist');
      new Function(scriptMatch[1]);
    }
  } finally {
    remoteServer.close();
    await rm(dir, { recursive: true, force: true });
  }
});

test('SkillProvider: built-in html-deck + user ~/.dsh/html-deck/skills/*.md discovery & live fs.watch invalidation', async () => {
  const userDir = await mkdtemp(join(tmpdir(), 'dsh-html-deck-skills-'));
  const ac = new AbortController();
  let invalidations = 0;
  try {
    const factory = createHtmlDeckSkillProvider({ userSkillsDir: userDir, watchEnabled: true });
    const provider = factory({
      signal: ac.signal,
      invalidate: () => { invalidations += 1; },
    });

    // Wait briefly for mkdir + fs.watch setup
    await new Promise((r) => setTimeout(r, 80));

    // Initial list has built-in html-deck
    const initial = await provider.list();
    assert.equal(initial.complete, true);
    const builtin = initial.candidates.find((c) => c.name === 'html-deck');
    assert.ok(builtin, 'Built-in html-deck skill must be listed');
    assert.equal(builtin.rank, BUNDLED_SKILL_RANK);
    const loadedBuiltin = await provider.get(builtin);
    assert.match(loadedBuiltin.content, /DSH HTML Deck/);

    // Add 3 custom user skills: frontmatter, plain markdown, and Chinese filename
    await writeFile(
      join(userDir, 'boss-weekly.md'),
      '---\nname: html-deck-boss-weekly\ndescription: 老板周报详尽文字留档规范\n---\n# 老板周报\n多写背景与结论。',
      'utf8',
    );
    await writeFile(join(userDir, 'cv-ablation.md'), '# CV 消融实验表格规范\n保留基线与指标提升。', 'utf8');
    await writeFile(join(userDir, '老板复盘.md'), '# 复盘风格\n重点写风险与行动项。', 'utf8');

    // Wait for debounced fs.watch invalidation
    await new Promise((r) => setTimeout(r, 260));
    assert.ok(invalidations >= 1, `Expected fs.watch to call invalidate(), got ${invalidations}`);

    const updated = await provider.list();
    assert.equal(updated.candidates.length, 4);
    const names = updated.candidates.map((c) => c.name);
    for (const n of names) {
      assert.match(n, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, `Invalid skill name: ${n}`);
    }
    assert.ok(names.includes('html-deck-boss-weekly'));
    assert.ok(names.includes('html-deck-cv-ablation'));

    const bossCand = updated.candidates.find((c) => c.name === 'html-deck-boss-weekly');
    const bossSkill = await provider.get(bossCand);
    assert.equal(bossSkill.description, '老板周报详尽文字留档规范');
    assert.match(bossSkill.content, /多写背景与结论/);
  } finally {
    ac.abort();
    await rm(userDir, { recursive: true, force: true });
  }
});
