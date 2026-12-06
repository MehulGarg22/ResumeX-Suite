import axios from 'axios';
import type { CognitoUserSession } from 'amazon-cognito-identity-js';
import { getSession } from '../components/loginAuth/auth';
import { api, fileDownload, sendFile } from './api';

jest.mock('axios');
jest.mock('../components/loginAuth/auth');
const request = jest.mocked(axios.request);

beforeEach(() => {
  jest.resetAllMocks();
  process.env.REACT_APP_BASE_URL = 'https://api.example.test';
  jest.mocked(getSession).mockResolvedValue({
    getAccessToken: () => ({ getJwtToken: () => 'test-access-token' }),
  } as CognitoUserSession);
});
afterAll(() => { delete process.env.REACT_APP_BASE_URL; });

it.each([401, 403, 404, 409, 413, 422])('preserves HTTP %i for callers', async status => {
  request.mockResolvedValue({ status, data: { detail: 'API error' } });
  await expect(api('/resumes')).rejects.toMatchObject({ status, message: 'API error' });
  expect(request).toHaveBeenCalledWith(expect.objectContaining({
    url: 'https://api.example.test/api/resumes', headers: { Authorization: 'Bearer test-access-token' },
  }));
});

it('sends only the signed headers to storage and returns the downloaded Blob', async () => {
  const url = 'https://storage.example.test/object';
  const headers = { 'If-None-Match': '*', 'x-amz-checksum-sha256': 'test-checksum', 'Content-Type': 'application/pdf' };
  const blob = new Blob(['test file']);
  await sendFile({ url, headers }, blob);
  expect(axios.put).toHaveBeenCalledWith(url, blob, { headers, validateStatus: expect.any(Function) });
  request.mockResolvedValue({ status: 200, data: { url } });
  jest.mocked(axios.get).mockResolvedValue({ data: blob });
  expect(await fileDownload('/resumes/test/exports/file/download')).toBe(blob);
  expect(axios.get).toHaveBeenCalledWith(url, { responseType: 'blob' });
});
