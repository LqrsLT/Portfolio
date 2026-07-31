import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, fetchAbout, fetchSkills } from './client';

function mockFetch(impl: typeof fetch) {
  vi.stubGlobal('fetch', vi.fn(impl));
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('api client', () => {
  it('returns the parsed body on success', async () => {
    mockFetch(async () => new Response(JSON.stringify({ intro: 'hi', email: 'a@b.c' })));
    await expect(fetchAbout()).resolves.toEqual({ intro: 'hi', email: 'a@b.c' });
  });

  it('calls the relative api path', async () => {
    mockFetch(async () => new Response('[]'));
    await fetchSkills();
    expect(fetch).toHaveBeenCalledWith('/api/skills', expect.anything());
  });

  it('turns a non-ok status into an ApiError carrying the status', async () => {
    mockFetch(async () => new Response('{"error":"request failed"}', { status: 500 }));
    await expect(fetchAbout()).rejects.toMatchObject({ name: 'ApiError', status: 500 });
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
    await expect(fetchAbout()).rejects.toThrow('Could not load this right now.');
  });
});
