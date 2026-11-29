import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  AdminError,
  ApiError,
  adminLogIn,
  fetchAbout,
  fetchSkills,
} from './client';

function mockFetch(impl: typeof fetch) {
  vi.stubGlobal('fetch', vi.fn(impl));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('returns the parsed body on success', async () => {
    mockFetch(
      async () => new Response(JSON.stringify({ intro: 'hi', email: 'a@b.c' })),
    );
    await expect(fetchAbout()).resolves.toEqual({
      intro: 'hi',
      email: 'a@b.c',
    });
  });

  it('calls the relative api path', async () => {
    mockFetch(async () => new Response('[]'));
    await fetchSkills();
    expect(fetch).toHaveBeenCalledWith('/api/skills', expect.anything());
  });

  it('turns a non-ok status into an ApiError carrying the status', async () => {
    mockFetch(
      async () => new Response('{"error":"request failed"}', { status: 500 }),
    );
    await expect(fetchAbout()).rejects.toMatchObject({
      name: 'ApiError',
      status: 500,
    });
  });

  it('turns a network failure into an ApiError', async () => {
    mockFetch(async () => {
      throw new TypeError('network down');
    });
    await expect(fetchAbout()).rejects.toBeInstanceOf(ApiError);
  });

  it('turns an unparseable body into an ApiError', async () => {
    mockFetch(async () => new Response('not json'));
    await expect(fetchAbout()).rejects.toBeInstanceOf(ApiError);
  });

  it('lets an abort through so callers can ignore it', async () => {
    mockFetch(async () => {
      throw new DOMException('aborted', 'AbortError');
    });
    await expect(fetchAbout()).rejects.toBeInstanceOf(DOMException);
  });

  it('never leaks the status into the message', async () => {
    mockFetch(async () => new Response('nope', { status: 404 }));
    await expect(fetchAbout()).rejects.toThrow(
      'Could not load this right now.',
    );
  });
});

describe('admin log in', () => {
  it('posts the name, password and code as json', async () => {
    mockFetch(async () => new Response('{"ok":true}'));
    await adminLogIn('lars', 'pw', '081804');

    const [path, init] = vi.mocked(fetch).mock.calls[0];
    expect(path).toBe('/api/admin/login');
    expect(init?.method).toBe('POST');
    expect(JSON.parse(String(init?.body))).toEqual({
      name: 'lars',
      password: 'pw',
      code: '081804',
    });
  });

  it('keeps the code a string, so a leading zero is not lost', async () => {
    mockFetch(async () => new Response('{"ok":true}'));
    await adminLogIn('lars', 'pw', '000123');

    const [, init] = vi.mocked(fetch).mock.calls[0];
    expect(String(init?.body)).toContain('"code":"000123"');
  });

  it('says the same thing for any wrong part of the login', async () => {
    mockFetch(
      async () => new Response('{"error":"not signed in"}', { status: 401 }),
    );
    await expect(adminLogIn('lars', 'pw', '123456')).rejects.toMatchObject({
      name: 'AdminError',
      status: 401,
      message: 'Those details did not work.',
    });
  });

  it('turns a malformed code answer into an AdminError', async () => {
    mockFetch(
      async () => new Response('{"error":"invalid input"}', { status: 400 }),
    );
    await expect(adminLogIn('lars', 'pw', '12345')).rejects.toBeInstanceOf(
      AdminError,
    );
  });
});
