import { createRemoteJWKSet, jwtVerify } from 'jose';
import { RequestError } from './posts.mjs';

const keysets = new Map();
function remoteKeys(issuer) {
  if (!keysets.has(issuer)) keysets.set(issuer, createRemoteJWKSet(new URL('/cdn-cgi/access/certs', issuer)));
  return keysets.get(issuer);
}
export async function authenticateOwner(request, env, getKeys = remoteKeys) {
  const issuer = env.ACCESS_TEAM_DOMAIN, audience = env.ACCESS_AUDIENCE, owner = env.OWNER_EMAIL;
  if (typeof issuer !== 'string' || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(issuer) || !audience || !owner) {
    throw new RequestError(503, 'Admin access is not configured.');
  }
  const token = request.headers.get('cf-access-jwt-assertion');
  if (!token) throw new RequestError(401, 'Sign-in required.');
  try {
    const { payload } = await jwtVerify(token, getKeys(issuer), { issuer, audience, algorithms: ['RS256'], requiredClaims: ['exp','iat','sub','email'] });
    if (payload.type !== 'app' || typeof payload.sub !== 'string' || !payload.sub || typeof payload.email !== 'string' || payload.email.toLowerCase() !== owner.toLowerCase()) throw new Error('not owner');
    return { email: payload.email };
  } catch { throw new RequestError(403, 'Access denied.'); }
}
