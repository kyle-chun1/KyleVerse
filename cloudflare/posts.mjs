import MarkdownIt from 'markdown-it';

export const CATEGORIES = ['Devotional', 'Blog', 'Prayer', 'News', 'Update', 'Other'];
const STATUSES = ['draft', 'published', 'archived'];
const markdown = new MarkdownIt({ html: false, linkify: false, breaks: false });
markdown.disable('image'); // No remote image requests, including from private previews.
export const renderMarkdown = text => markdown.render(text);
export class RequestError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}
const invalid = message => { throw new RequestError(400, message); };
const fields = 'id, slug, title, category, body, status, created_at, updated_at, published_at, revision';
const publicFields = 'slug, title, category, published_at, updated_at';
const rowId = id => /^[a-f0-9-]{36}$/.test(id);

export function validatePost(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) invalid('Invalid post.');
  const { title, category, body, status } = input;
  if (typeof title !== 'string' || !title.trim() || title.trim().length > 160) invalid('Enter a title (1–160 characters).');
  if (!CATEGORIES.includes(category)) invalid('Choose a category.');
  if (typeof body !== 'string' || body.length > 200000) invalid('Post body is too long.');
  if (!STATUSES.includes(status)) invalid('Invalid status.');
  if (status === 'published' && !body.trim()) invalid('Published posts cannot be empty.');
  return { title: title.trim(), category, body, status };
}
function revision(value) {
  if (!Number.isSafeInteger(value) || value < 1) invalid('Refresh this post before changing it.');
  return value;
}
function slugFor(title, id) {
  const base = title.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 72).replace(/-+$/g, '');
  return `${base || 'post'}-${id.slice(0, 8)}`;
}
export async function publicList(db) {
  const { results } = await db.prepare(`SELECT ${publicFields} FROM posts WHERE status = 'published' ORDER BY published_at DESC, id LIMIT 500`).all();
  return results;
}
export async function publicPost(db, slug) {
  if (!/^[a-z0-9-]{1,100}$/.test(slug)) return null;
  const row = await db.prepare(`SELECT ${publicFields}, body FROM posts WHERE slug = ? AND status = 'published'`).bind(slug).first();
  if (!row) return null;
  const { body, ...meta } = row;
  return { ...meta, html: renderMarkdown(body) };
}
export async function adminList(db) {
  const { results } = await db.prepare('SELECT id, slug, title, category, status, created_at, updated_at, published_at, revision FROM posts ORDER BY updated_at DESC LIMIT 1000').all();
  return results;
}
export async function adminPost(db, id) {
  if (!rowId(id)) return null;
  return await db.prepare(`SELECT ${fields} FROM posts WHERE id = ?`).bind(id).first();
}
export async function createPost(db, input) {
  const post = validatePost(input);
  if (post.status === 'archived') invalid('Save as a draft first.');
  const id = crypto.randomUUID(), slug = slugFor(post.title, id), now = new Date().toISOString();
  await db.prepare('INSERT INTO posts (id,slug,title,category,body,status,created_at,updated_at,published_at) VALUES (?,?,?,?,?,?,?,?,?)')
    .bind(id, slug, post.title, post.category, post.body, post.status, now, now, post.status === 'published' ? now : null).run();
  return await adminPost(db, id);
}
export async function updatePost(db, id, input) {
  if (!rowId(id)) throw new RequestError(404, 'Post not found.');
  const post = validatePost(input), version = revision(input.revision), now = new Date().toISOString();
  const result = await db.prepare(`UPDATE posts SET title=?, category=?, body=?, status=?, updated_at=?, published_at=CASE WHEN ?='published' THEN COALESCE(published_at, ?) ELSE published_at END, revision=revision+1 WHERE id=? AND revision=?`)
    .bind(post.title, post.category, post.body, post.status, now, post.status, now, id, version).run();
  if (result.meta.changes !== 1) throw new RequestError(409, 'Post changed or was removed. Reload before editing.');
  return await adminPost(db, id);
}
export async function deletePost(db, id, input) {
  if (!rowId(id)) throw new RequestError(404, 'Post not found.');
  if (!input || input.confirm !== true) invalid('Confirm permanent deletion.');
  const result = await db.prepare('DELETE FROM posts WHERE id=? AND revision=?').bind(id, revision(input.revision)).run();
  if (result.meta.changes !== 1) throw new RequestError(409, 'Post changed or was removed. Reload before deleting.');
}
