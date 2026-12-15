import { createHash } from 'node:crypto';
import { watch } from 'node:fs';
import { mkdir, readdir, readFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { basename, join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

export const BUNDLED_SKILL_RANK = 600;
export const DEFAULT_USER_SKILLS_DIR = join(homedir(), '.dsh', 'html-deck', 'skills');
export const DEFAULT_BUILTIN_SKILL_DIR = fileURLToPath(new URL('./skills/html-deck/', import.meta.url));

const SKILL_NAME_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toValidSkillName(rawName, fallbackBase) {
  const clean = String(rawName || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (clean && SKILL_NAME_RE.test(clean)) return clean;
  const baseSlug = String(fallbackBase || '')
    .replace(/\.md$/i, '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (baseSlug) {
    const prefixed = baseSlug.startsWith('html-deck-') ? baseSlug : `html-deck-${baseSlug}`;
    if (SKILL_NAME_RE.test(prefixed)) return prefixed;
  }
  const hash = createHash('sha256').update(String(fallbackBase || rawName || 'custom')).digest('hex').slice(0, 6);
  return `html-deck-custom-${hash}`;
}

export function parseMarkdownSkill(raw, filename, filePath, { isBuiltin = false } = {}) {
  const text = String(raw || '').replace(/^\uFEFF/, '');
  let fmName = '';
  let fmDesc = '';
  let body = text;

  const fmMatch = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (fmMatch) {
    const header = fmMatch[1];
    body = fmMatch[2];
    const nameMatch = header.match(/^\s*name\s*:\s*['"]?([^'"\r\n]+)['"]?\s*$/m);
    const descMatch = header.match(/^\s*description\s*:\s*['"]?([^'"\r\n]+)['"]?\s*$/m);
    if (nameMatch) fmName = nameMatch[1].trim();
    if (descMatch) fmDesc = descMatch[1].trim();
  }

  const name = isBuiltin ? 'html-deck' : toValidSkillName(fmName, filename);
  let description = fmDesc;
  if (!description) {
    const firstLine = body
      .split(/\r?\n/)
      .map((l) => l.replace(/^#+\s*/, '').trim())
      .find((l) => l.length > 0);
    description = firstLine
      ? firstLine.slice(0, 140)
      : `自定义 HTML 汇报风格规范 (${basename(filename, '.md')})`;
  }

  return {
    name,
    description,
    content: body.trim(),
    filePath,
  };
}

export function createHtmlDeckSkillProvider({
  builtinDir = DEFAULT_BUILTIN_SKILL_DIR,
  userSkillsDir = DEFAULT_USER_SKILLS_DIR,
  watchEnabled = true,
} = {}) {
  const resolvedBuiltinDir = resolve(builtinDir);
  const resolvedUserDir = resolve(userSkillsDir);

  async function loadAll() {
    const entries = new Map();

    // 1. Built-in core skill
    const builtinPath = join(resolvedBuiltinDir, 'SKILL.md');
    try {
      const raw = await readFile(builtinPath, 'utf8');
      const parsed = parseMarkdownSkill(raw, 'SKILL.md', builtinPath, { isBuiltin: true });
      entries.set(parsed.name, {
        ...parsed,
        dir: resolvedBuiltinDir,
        source: 'bundled',
      });
    } catch {}

    // 2. User custom markdown skills (~/.dsh/html-deck/skills/*.md)
    try {
      const files = await readdir(resolvedUserDir, { withFileTypes: true });
      files.sort((a, b) => a.name.localeCompare(b.name));
      for (const f of files) {
        if (!f.isFile() || !f.name.toLowerCase().endsWith('.md') || f.name.startsWith('.')) continue;
        const full = join(resolvedUserDir, f.name);
        try {
          const raw = await readFile(full, 'utf8');
          const parsed = parseMarkdownSkill(raw, f.name, full, { isBuiltin: false });
          if (parsed.name === 'html-deck') {
            // Allow user to override or extend? Keep distinct name unless explicitly overriding;
            // if user puts html-deck.md, let it replace the built-in entry cleanly.
            entries.set('html-deck', { ...parsed, dir: resolvedUserDir, source: 'user' });
          } else {
            entries.set(parsed.name, { ...parsed, dir: resolvedUserDir, source: 'user' });
          }
        } catch {}
      }
    } catch (err) {
      if (err?.code !== 'ENOENT') throw err;
    }

    return entries;
  }

  return (control) => {
    let watcher = null;
    let debounceTimer = null;

    if (watchEnabled) {
      mkdir(resolvedUserDir, { recursive: true })
        .then(() => {
          if (control?.signal?.aborted) return;
          try {
            watcher = watch(resolvedUserDir, () => {
              clearTimeout(debounceTimer);
              debounceTimer = setTimeout(() => {
                control?.invalidate?.();
              }, 120);
            });
            watcher.on('error', () => {});
          } catch {}
        })
        .catch(() => {});

      control?.signal?.addEventListener?.('abort', () => {
        clearTimeout(debounceTimer);
        try { watcher?.close(); } catch {}
        watcher = null;
      }, { once: true });
    }

    return {
      name: 'dsh-html-deck',
      async list() {
        const entries = await loadAll();
        const candidates = [];
        for (const item of entries.values()) {
          candidates.push({
            name: item.name,
            description: item.description,
            invocation: { modelInvocable: true, userInvocable: true },
            provider: 'dsh-html-deck',
            source: 'bundled',
            rank: BUNDLED_SKILL_RANK,
            resourceBase: { kind: 'directory', path: item.dir.split(sep).join('/') },
            locator: item.filePath,
          });
        }
        return { candidates, complete: true };
      },
      async get(candidate) {
        const entries = await loadAll();
        const item = entries.get(candidate.name);
        if (!item) return undefined;
        const { rank: _rank, locator: _locator, ...summary } = candidate;
        return { ...summary, content: item.content };
      },
    };
  };
}
