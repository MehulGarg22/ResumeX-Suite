import { docxMime, id, type Asset, type Export, type Original } from './model';

type Runtime = { api: string; cognito: string; client: string };
type Tokens = { access_token: string; refresh_token?: string; expires_in: number; expiresAt?: number };
let runtime: Runtime | null = null;
let tokens: Tokens | null = null;
let refreshing: Promise<Tokens> | undefined;
export const development = import.meta.env.DEV && import.meta.env.VITE_DDG_DEVELOPMENT === 'true';
const root = () => window.location.origin + '/';
const base64url = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const authKey = (config: Runtime, purpose: 'session' | 'verifier' | 'state') => `ddg:${purpose}:${config.cognito}:${config.client}`;

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
function retain(next: Tokens, config: Runtime) {
  tokens = { ...next, refresh_token: next.refresh_token ?? tokens?.refresh_token, expiresAt: Date.now() + next.expires_in * 1000 };
  sessionStorage.setItem(authKey(config, 'session'), JSON.stringify(tokens));
  return tokens;
}
async function tokenRequest(parameters: Record<string, string>) {
  const config = runtime;
  if (!config) throw new Error('Sign-in configuration is unavailable.');
  const response = await fetch(config.cognito + '/oauth2/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ ...parameters, client_id: config.client }),
  });
  if (!response.ok) throw new ApiError(401, 'Your session expired. Sign in again.');
  return retain(await response.json() as Tokens, config);
}
export async function initializeAuth() {
  if (development) return true;
  const config = await fetch('/runtime-config.json', { cache: 'no-store' });
  if (!config.ok) throw new Error('The DDG runtime configuration is missing.');
  const candidate = await config.json() as Runtime;
  if (!candidate.api?.startsWith('https://') || !candidate.cognito?.startsWith('https://') || !/^[a-z0-9]+$/.test(candidate.client)) {
    throw new Error('The DDG runtime configuration is invalid.');
  }
  runtime = candidate;
  try { tokens = JSON.parse(sessionStorage.getItem(authKey(candidate, 'session')) ?? 'null') as Tokens | null; }
  catch { tokens = null; }
  const query = new URLSearchParams(location.search);
  if (query.has('error') || query.has('code')) {
    history.replaceState(null, '', root() + location.hash);
    const verifierKey = authKey(candidate, 'verifier');
    const stateKey = authKey(candidate, 'state');
    const verifier = sessionStorage.getItem(verifierKey);
    const state = sessionStorage.getItem(stateKey);
    sessionStorage.removeItem(verifierKey);
    sessionStorage.removeItem(stateKey);
    if (!verifier || !state || state !== query.get('state') || !query.get('code')) throw new Error('Sign-in could not be verified. Start sign-in again.');
    await tokenRequest({ grant_type: 'authorization_code', code: query.get('code')!, redirect_uri: root(), code_verifier: verifier });
  }
  return Boolean(tokens);
}
export async function signIn() {
  if (!runtime) throw new Error('The hosted sign-in service is unavailable.');
  const verifier = base64url(crypto.getRandomValues(new Uint8Array(48)));
  const state = base64url(crypto.getRandomValues(new Uint8Array(24)));
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))));
  sessionStorage.setItem(authKey(runtime, 'verifier'), verifier);
  sessionStorage.setItem(authKey(runtime, 'state'), state);
  const query = new URLSearchParams({
    client_id: runtime.client, response_type: 'code', scope: 'openid ddg-api/resumes',
    redirect_uri: root(), state, code_challenge: challenge, code_challenge_method: 'S256',
  });
  location.assign(runtime.cognito + '/oauth2/authorize?' + query);
}
export async function signOut(owner: string) {
  Object.keys(localStorage).filter(key => key.startsWith('ddg:draft:' + owner + ':')).forEach(key => localStorage.removeItem(key));
  const token = tokens?.refresh_token;
  tokens = null;
  if (runtime) {
    sessionStorage.removeItem(authKey(runtime, 'session'));
    if (token) await fetch(runtime.cognito + '/oauth2/revoke', {
      method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: runtime.client, token }),
    }).catch(() => undefined);
    location.assign(runtime.cognito + '/logout?' + new URLSearchParams({ client_id: runtime.client, logout_uri: root() }));
  } else location.reload();
}
async function accessToken() {
  if (development) return null;
  if (tokens && (tokens.expiresAt ?? 0) > Date.now() + 20_000) return tokens.access_token;
  if (!tokens?.refresh_token) throw new ApiError(401, 'Sign in to access your resumes.');
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: tokens.refresh_token }).finally(() => { refreshing = undefined; });
  return (await refreshing).access_token;
}
export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const token = await accessToken();
  const headers = new Headers();
  if (token) headers.set('Authorization', 'Bearer ' + token);
  const form = data instanceof FormData;
  if (data !== undefined && !form) headers.set('Content-Type', 'application/json');
  const response = await fetch((development ? '' : runtime!.api) + '/api' + path, {
    method, headers, body: data === undefined ? undefined : form ? data : JSON.stringify(data),
  });
  if (!response.ok) {
    const error = await response.json().catch(() => null);
    throw new ApiError(response.status, typeof error?.detail === 'string' ? error.detail : 'The request could not be completed.');
  }
  return response.status === 204 ? undefined as T : response.json() as Promise<T>;
}
export async function all<T>(path: string): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | null = null;
  do {
    const page: { items: T[]; cursor: string | null } = await api(path + (cursor ? '?cursor=' + encodeURIComponent(cursor) : ''));
    items.push(...page.items);
    cursor = page.cursor;
  } while (cursor);
  return items;
}
export const errorText = (error: unknown) => error instanceof Error ? error.message : 'The request failed. Try again.';
export async function sha256(blob: Blob | Uint8Array): Promise<string> {
  const bytes = blob instanceof Blob ? await blob.arrayBuffer() : Uint8Array.from(blob).buffer;
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), value => value.toString(16).padStart(2, '0')).join('');
}
export function pdfName(value: string) {
  let name = value.replace(/[<>:"/\\|?*\u0000-\u001f\u007f]/g, '-').replace(/^[ .]+|[ .]+$/g, '').replace(/\.pdf$/i, '').slice(0, 120).trim();
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i.test(name)) name = '_' + name;
  return (name || 'resume') + '.pdf';
}
export function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function fileDownload(path: string) {
  const { url } = await api<{ url: string }>(path);
  const response = await fetch(url, { cache: 'no-store' });
  if (!response.ok) throw new Error('The file is unavailable. Refresh and retry.');
  return response.blob();
}
export type Upload = { url: string; headers: Record<string, string> } | null;
export async function sendFile(upload: Upload, blob: Blob) {
  if (!upload) return;
  const response = await fetch(upload.url, { method: 'PUT', headers: upload.headers, body: blob });
  if (!response.ok && response.status !== 412 && !(development && response.status === 409)) throw new Error('Upload interrupted. Retry to finish saving the same file.');
}
export async function createPhoto(file: File) {
  if (file.size > 2 * 1024 * 1024 || !['image/png', 'image/jpeg'].includes(file.type)) throw new Error('Use a PNG or JPEG photo up to 2 MiB.');
  const key = id();
  const info = { id: key, size: file.size, mime: file.type, checksum: await sha256(file) };
  const { upload } = await api<{ upload: Upload }>('/assets', 'POST', info);
  await sendFile(upload, file);
  return api<Asset>('/assets/' + key + '/complete', 'POST');
}
export async function uploadExport(resumeId: string, info: Omit<Export, 'status' | 'createdAt' | 'resumeId'>, blob: Blob) {
  const path = '/resumes/' + resumeId + '/exports';
  const { upload } = await api<{ upload: Upload }>(path, 'POST', info);
  await sendFile(upload, blob);
  return api<Export>(path + '/' + info.id + '/complete', 'POST');
}
export async function uploadOriginal(resumeId: string, file: File, originalId = id()) {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!file.size || file.size > 2 * 1024 * 1024 || (extension !== 'pdf' && extension !== 'docx')) {
    throw new Error('Choose a PDF or DOCX original up to 2 MiB.');
  }
  const mime = extension === 'pdf' ? 'application/pdf' : docxMime;
  const path = '/resumes/' + resumeId + '/originals';
  const { upload } = await api<{ upload: Upload }>(path, 'POST', {
    id: originalId, filename: file.name.slice(0, 300), size: file.size, mime, checksum: await sha256(file),
  });
  await sendFile(upload, file);
  return api<Original>(path + '/' + originalId + '/complete', 'POST');
}
