import { RequestError } from './posts.mjs';

export const safeHeaders = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
export const adminHeaders = { ...safeHeaders, 'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'", 'X-Frame-Options': 'DENY', 'X-Robots-Tag': 'noindex, nofollow' };
export function json(data, status = 200, headers = safeHeaders) {
  return new Response(JSON.stringify(data), { status, headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' } });
}
export function errorResponse(error, headers = safeHeaders) {
  if (error instanceof RequestError) return json({ error: error.message }, error.status, headers);
  return json({ error: 'Unable to complete request.' }, 500, headers);
}
export async function readJson(request) {
  if (!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type') || '')) throw new RequestError(415, 'JSON required.');
  const reader = request.body?.getReader();
  if (!reader) throw new RequestError(400, 'Missing request body.');
  const chunks = []; let length = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 1050000) { await reader.cancel(); throw new RequestError(413, 'Request too large.'); }
      chunks.push(value);
    }
    const bytes = new Uint8Array(length); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch (error) { if (error instanceof RequestError) throw error; throw new RequestError(400, 'Invalid JSON.'); }
}
