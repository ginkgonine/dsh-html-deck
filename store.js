import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';

export const DEFAULT_STATE_FILE = join(homedir(), '.dsh', 'html-deck', 'state.json');

export class DeckError extends Error {
  constructor(code, message, status = 400, details = {}) {
    super(message);
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export class DeckStore {
  constructor(stateFile = DEFAULT_STATE_FILE, { uuid = randomUUID, now = () => new Date().toISOString() } = {}) {
    this.stateFile = resolve(stateFile);
    this.uuid = uuid;
    this.now = now;
    this.state = { version: 1, decks: [], mediaSources: [], snippets: [] };
    this.pending = Promise.resolve();
    this.loaded = false;
  }

  serialize(fn) {
    const next = this.pending.then(fn);
    this.pending = next.then(() => undefined, () => undefined);
    return next;
  }

  async load() {
    return this.serialize(async () => {
      if (this.loaded) return this.state;
      await this._loadUnlocked();
      return this.state;
    });
  }

  async _persist() {
    await mkdir(dirname(this.stateFile), { recursive: true });
    const tmp = `${this.stateFile}.${process.pid}.${Date.now()}.tmp`;
    await writeFile(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    await rename(tmp, this.stateFile);
  }

  async snapshot() {
    await this.load();
    return {
      decks: this.state.decks.map((d) => ({ ...d })),
      mediaSources: this.state.mediaSources.map((m) => ({ ...m })),
      snippets: this.state.snippets.map((s) => ({ ...s })),
    };
  }

  async getDeck(id) {
    await this.load();
    const deck = this.state.decks.find((d) => d.id === id);
    if (!deck) throw new DeckError('DECK_NOT_FOUND', `Deck "${id}" not found.`, 404);
    return { ...deck };
  }

  async getMediaSource(id) {
    await this.load();
    const src = this.state.mediaSources.find((m) => m.id === id);
    if (!src) throw new DeckError('MEDIA_SOURCE_NOT_FOUND', `Media source "${id}" not found.`, 404);
    return { ...src };
  }

  async upsertDeck({ id, title, filePath, sessionId, mediaSourceIds }) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const absPath = resolve(String(filePath || ''));
      const ts = this.now();
      let existing = id
        ? this.state.decks.find((d) => d.id === id)
        : this.state.decks.find((d) => d.filePath === absPath);
      if (existing) {
        if (title !== undefined) existing.title = String(title).trim() || existing.title;
        if (filePath !== undefined) existing.filePath = absPath;
        if (sessionId !== undefined) existing.sessionId = sessionId || undefined;
        if (mediaSourceIds !== undefined) existing.mediaSourceIds = Array.isArray(mediaSourceIds) ? mediaSourceIds : [];
        existing.updatedAt = ts;
      } else {
        existing = {
          id: id || this.uuid(),
          title: String(title || '').trim() || absPath.split('/').pop() || 'Untitled Report',
          filePath: absPath,
          sessionId: sessionId || undefined,
          mediaSourceIds: Array.isArray(mediaSourceIds) ? mediaSourceIds : [],
          createdAt: ts,
          updatedAt: ts,
        };
        this.state.decks.unshift(existing);
      }
      await this._persist();
      return { ...existing };
    });
  }

  async deleteDeck(id) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const idx = this.state.decks.findIndex((d) => d.id === id);
      if (idx === -1) throw new DeckError('DECK_NOT_FOUND', `Deck "${id}" not found.`, 404);
      const [removed] = this.state.decks.splice(idx, 1);
      await this._persist();
      return { deleted: true, id: removed.id };
    });
  }

  async upsertMediaSource({ id, name, kind, pathOrUrl, galleryUrl }) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const normalizedKind = kind === 'remote_http' ? 'remote_http' : 'local';
      const normalizedTarget = normalizedKind === 'local'
        ? resolve(String(pathOrUrl || ''))
        : String(pathOrUrl || '').trim().replace(/\/+$/, '');
      if (!normalizedTarget) {
        throw new DeckError('INVALID_INPUT', 'pathOrUrl is required.');
      }
      const ts = this.now();
      let existing = id ? this.state.mediaSources.find((m) => m.id === id) : null;
      if (existing) {
        if (name !== undefined) existing.name = String(name).trim() || existing.name;
        existing.kind = normalizedKind;
        existing.pathOrUrl = normalizedTarget;
        if (galleryUrl !== undefined) existing.galleryUrl = String(galleryUrl || '').trim() || undefined;
        existing.updatedAt = ts;
      } else {
        existing = {
          id: id || this.uuid(),
          name: String(name || '').trim() || normalizedTarget,
          kind: normalizedKind,
          pathOrUrl: normalizedTarget,
          galleryUrl: String(galleryUrl || '').trim() || undefined,
          createdAt: ts,
          updatedAt: ts,
        };
        this.state.mediaSources.push(existing);
      }
      await this._persist();
      return { ...existing };
    });
  }

  async deleteMediaSource(id) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const idx = this.state.mediaSources.findIndex((m) => m.id === id);
      if (idx === -1) throw new DeckError('MEDIA_SOURCE_NOT_FOUND', `Media source "${id}" not found.`, 404);
      const [removed] = this.state.mediaSources.splice(idx, 1);
      await this._persist();
      return { deleted: true, id: removed.id };
    });
  }

  async upsertSnippet({ id, name, category, html, css }) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const trimmedName = String(name || '').trim();
      const rawHtml = String(html || '').trim();
      if (!trimmedName) throw new DeckError('INVALID_INPUT', 'Snippet name is required.');
      if (!rawHtml) throw new DeckError('INVALID_INPUT', 'Snippet html is required.');
      const ts = this.now();
      let existing = id ? this.state.snippets.find((s) => s.id === id) : null;
      if (existing) {
        existing.name = trimmedName;
        if (category !== undefined) existing.category = String(category || '自定义').trim();
        existing.html = rawHtml;
        existing.css = css ? String(css) : '';
        existing.updatedAt = ts;
      } else {
        existing = {
          id: id || this.uuid(),
          name: trimmedName,
          category: String(category || '自定义').trim() || '自定义',
          html: rawHtml,
          css: css ? String(css) : '',
          createdAt: ts,
          updatedAt: ts,
        };
        this.state.snippets.unshift(existing);
      }
      await this._persist();
      return { ...existing };
    });
  }

  async deleteSnippet(id) {
    return this.serialize(async () => {
      if (!this.loaded) await this._loadUnlocked();
      const idx = this.state.snippets.findIndex((s) => s.id === id);
      if (idx === -1) throw new DeckError('SNIPPET_NOT_FOUND', `Snippet "${id}" not found.`, 404);
      const [removed] = this.state.snippets.splice(idx, 1);
      await this._persist();
      return { deleted: true, id: removed.id };
    });
  }

  async _loadUnlocked() {
    try {
      const raw = await readFile(this.stateFile, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        this.state = {
          version: 1,
          decks: Array.isArray(parsed.decks) ? parsed.decks : [],
          mediaSources: Array.isArray(parsed.mediaSources) ? parsed.mediaSources : [],
          snippets: Array.isArray(parsed.snippets) ? parsed.snippets : [],
        };
      }
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }
    this.loaded = true;
  }
}
