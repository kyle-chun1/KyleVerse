import { publicList, publicPost } from './posts.mjs';
import { json, errorResponse } from './http.mjs';

export default {
  async fetch(request, env) {
    const url = new URL(request.url), path = url.pathname;
    if (path === '/api/writing/posts' || path.startsWith('/api/writing/posts/')) {
      if (request.method !== 'GET') return json({ error: 'Method not allowed.' }, 405);
      try {
        if (path === '/api/writing/posts') return json({ posts: await publicList(env.POSTS) });
        const post = await publicPost(env.POSTS, path.slice('/api/writing/posts/'.length));
        return post ? json({ post }) : json({ error: 'Post not found.' }, 404);
      } catch (error) { return errorResponse(error); }
    }
    if (path.startsWith('/api/') || path === '/admin' || path.startsWith('/admin/')) return json({ error: 'Not found.' }, 404);
    if (!['GET','HEAD'].includes(request.method)) return json({ error: 'Method not allowed.' }, 405);
    return env.ASSETS.fetch(request);
  }
};
