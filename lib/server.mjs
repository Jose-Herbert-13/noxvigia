import { createHmac, createSign, randomBytes, timingSafeEqual } from 'node:crypto';
import { createSheetsClient } from './sheets.mjs';
const mode = process.env.NOXVIGIA_MODE || 'auto';
export const shared = mode !== 'demo' && (mode !== 'auto' || Boolean(process.env.REGISTRY_SHEET_ID || process.env.GOOGLE_PRIVATE_KEY || process.env.GOOGLE_SERVICE_ACCOUNT_JSON || process.env.GOOGLE_CLIENT_ID));
export const required = ['APP_URL', 'GOOGLE_CLIENT_ID', 'GOOGLE_CLIENT_SECRET', 'SESSION_SECRET', 'REGISTRY_SHEET_ID'];
export function serviceAccount() {
  if (process.env.GOOGLE_SERVICE_ACCOUNT_JSON?.trim()) {
    const data = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    if (typeof data.client_email !== 'string' || typeof data.private_key !== 'string') {
      throw new Error('JSON da conta de serviço inválido.');
    }
    return {email:data.client_email, privateKey:data.private_key};
  }
  return {email:process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL, privateKey:process.env.GOOGLE_PRIVATE_KEY};
}
export function spreadsheetId(value=process.env.REGISTRY_SHEET_ID) {
  const raw=String(value||'').trim();
  if (/^[A-Za-z0-9_-]+$/.test(raw)) return raw;
  const url=new URL(raw);
  const match=url.pathname.match(/^\/spreadsheets\/d\/([A-Za-z0-9_-]+)(?:\/|$)/);
  if(url.protocol==='https:' && url.hostname==='docs.google.com' && match) return match[1];
  throw new Error('ID ou URL da planilha inválido.');
}
export function configured() {
  if (!required.every(k => process.env[k]?.trim()) || process.env.SESSION_SECRET.length < 32) return false;
  try {
    const account = serviceAccount();
    if(!account.email?.trim() || !account.privateKey?.trim())return false;
    spreadsheetId();
    const url = new URL(process.env.APP_URL);
    return (url.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(url.hostname) && url.protocol === 'http:') && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash;
  } catch {
    return false;
  }
}
export const appUrl = () => new URL(process.env.APP_URL).origin;

export function sign(value) {
  const payload = Buffer.from(JSON.stringify(value)).toString('base64url');
  return payload + '.' + createHmac('sha256', process.env.SESSION_SECRET).update(payload).digest('base64url');
}
export function verify(token) {
  try {
    if (!configured()) return null;
    const [p, s, extra] = token.split('.');
    if (!p || !s || extra !== undefined) return null;
    const sig = createHmac('sha256', process.env.SESSION_SECRET).update(p).digest();
    const actual = Buffer.from(s, 'base64url');
    if (actual.toString('base64url') !== s || actual.length !== sig.length || !timingSafeEqual(actual, sig)) return null;
    const data = JSON.parse(Buffer.from(p, 'base64url'));
    return data.exp > Date.now() ? data : null;
  } catch {
    return null;
  }
}
export function session(req) {
  const data = verify(req.cookies.get('noxvigia_session')?.value || '');
  return data?.kind === 'session' && typeof data.email === 'string' && typeof data.sub === 'string' ? data : null;
}
export const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'lax',
  secure: appUrl().startsWith('https:'),
  path: '/'
});
export const nonce = () => randomBytes(32).toString('base64url');
let cache;
export async function accessToken() {
  if (cache && cache.exp > Date.now() + 30000) return cache.token;
  const account = serviceAccount();
  const now = Math.floor(Date.now() / 1000),
    encode = v => Buffer.from(JSON.stringify(v)).toString('base64url');
  const claim = encode({
    alg: 'RS256',
    typ: 'JWT'
  }) + '.' + encode({
    iss: account.email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    iat: now,
    exp: now + 3600
  });
  const signer = createSign('RSA-SHA256');
  signer.update(claim);
  signer.end();
  const assertion = claim + '.' + signer.sign(account.privateKey.replace(/\\n/g, '\n'), 'base64url');
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion
    }),
    cache: 'no-store'
  });
  if (!response.ok) throw Error('Falha de autenticação na planilha.');
  const data = await response.json();
  cache = {
    token: data.access_token,
    exp: Date.now() + data.expires_in * 1000
  };
  return cache.token;
}
const tenantClients=new Map();
export function tenantSheets(sheetId) {
  let client=tenantClients.get(sheetId);
  if(!client){
    client=createSheetsClient({sheetId,getToken:accessToken});
    if(tenantClients.size>=100)tenantClients.delete(tenantClients.keys().next().value);
    tenantClients.set(sheetId,client);
  }
  return client;
}
let registryClient;
export function registrySheets(){
  if(!registryClient)registryClient=createSheetsClient({
    sheetId:spreadsheetId(),getToken:accessToken,tab:'Comunidades',
    allowedTypes:['community.create','community.update','invite.create','invite.accept','invite.revoke','member.remove']
  });
  return registryClient;
}
