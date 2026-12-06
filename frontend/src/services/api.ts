import axios from 'axios';
import { docxMime, id, type Asset, type Export, type Original } from '../models/resume';
import { getSession } from '../components/loginAuth/auth';

export const development = process.env.NODE_ENV === 'development' && process.env.REACT_APP_DDG_DEVELOPMENT === 'true';

export class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
export async function api<T>(path: string, method = 'GET', data?: unknown): Promise<T> {
  const headers: Record<string, string> = {};
  let base = '';
  if (!development) {
    base = (process.env.REACT_APP_BASE_URL || '').replace(/\/+$/, '');
    if (!/^https:\/\//.test(base)) throw new Error('Configure an HTTPS DDG API address.');
    const session = await getSession().catch(error => {
      if (error?.name === 'NotAuthorizedException' || error?.name === 'UserNotFoundException') {
        throw new ApiError(401, 'Your session expired. Sign in again.');
      }
      throw error;
    });
    if (!session) throw new ApiError(401, 'Sign in to access your resumes.');
    headers.Authorization = 'Bearer ' + session.getAccessToken().getJwtToken();
  }
  const response = await axios.request<T>({ url: base + '/api' + path, method, headers, data, validateStatus: () => true });
  if (response.status >= 400) {
    const details = response.data as { detail?: unknown } | null;
    throw new ApiError(response.status, typeof details?.detail === 'string' ? details.detail : 'The request could not be completed.');
  }
  return response.status === 204 ? undefined as T : response.data;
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
  const response = await axios.get<Blob>(url, { responseType: 'blob' });
  return response.data;
}
export type Upload = { url: string; headers: Record<string, string> } | null;
export async function sendFile(upload: Upload, blob: Blob) {
  if (!upload) return;
  await axios.put(upload.url, blob, {
    headers: upload.headers,
    validateStatus: status => (status >= 200 && status < 300) || status === 412 || (development && status === 409),
  });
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
