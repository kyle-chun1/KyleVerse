import { authenticateOwner } from './auth.mjs';
import { adminList, adminPost, createPost, updatePost, deletePost, renderMarkdown, RequestError } from './posts.mjs';
import { json, readJson, errorResponse, adminHeaders } from './http.mjs';
import { ADMIN_HTML, ADMIN_CSS, ADMIN_JS } from './admin-ui.mjs';

const response = (body, type) => new Response(body, { headers: { ...adminHeaders, 'Content-Type': `${type}; charset=utf-8` } });
const result = (body, status = 200) => json(body, status, adminHeaders);
export function createAdminHandler(authenticate = authenticateOwner) {
  return async function fetch(request, env) {
    try {
      // Do this before serving even the editor UI or routing an API request.
      const owner = await authenticate(request, env);
      const url = new URL(request.url), path = url.pathname, method = request.method;
      if (!['GET','HEAD'].includes(method) && request.headers.get('origin') !== url.origin) {
        throw new RequestError(403, 'Origin not allowed.');
      }
      if (method === 'GET') {
        if (path === '/') return response(ADMIN_HTML, 'text/html');
        if (path === '/admin.css') return response(ADMIN_CSS, 'text/css');
        if (path === '/admin.js') return response(ADMIN_JS, 'text/javascript');
        if (path === '/api/session') return result({ email: owner.email });
        if (path === '/api/posts') return result({ posts: await adminList(env.POSTS) });
        if (path.startsWith('/api/posts/')) {
          const post = await adminPost(env.POSTS, path.slice('/api/posts/'.length));
          return post ? result({ post }) : result({ error: 'Post not found.' }, 404);
        }
      }
      if (method === 'POST' && path === '/api/preview') {
        const input = await readJson(request);
        if (typeof input?.body !== 'string' || input.body.length > 200000) throw new RequestError(400, 'Invalid post body.');
        return result({ html: renderMarkdown(input.body) });
      }
      if (method === 'POST' && path === '/api/posts') return result({ post: await createPost(env.POSTS, await readJson(request)) }, 201);
      if (path.startsWith('/api/posts/')) {
        const id = path.slice('/api/posts/'.length);
        if (method === 'PUT') return result({ post: await updatePost(env.POSTS, id, await readJson(request)) });
        if (method === 'DELETE') { await deletePost(env.POSTS, id, await readJson(request)); return result({ deleted: true }); }
      }
      return result({ error: 'Not found.' }, 404);
    } catch (error) { return errorResponse(error, adminHeaders); }
  };
}
export default { fetch: createAdminHandler() };
