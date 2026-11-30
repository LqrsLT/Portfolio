// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useApi } from './useApi';

// auto cleanup only registers when vitest runs with globals, which this project
// does not, so unmount between tests by hand
afterEach(cleanup);

describe('useApi', () => {
  it('starts loading and then hands over the data', async () => {
    const fetcher = vi.fn(async () => 'payload');
    const { result } = renderHook(() => useApi(fetcher));

    expect(result.current.loading).toBe(true);
    await waitFor(() => expect(result.current.loading).toBe(false));
    expect(result.current.data).toBe('payload');
    expect(result.current.error).toBeNull();
  });

  it('surfaces the failure message', async () => {
    const fetcher = vi.fn(async () => {
      throw new Error('Could not load this right now.');
    });
    const { result } = renderHook(() => useApi(fetcher));

    await waitFor(() => expect(result.current.error).toBe('Could not load this right now.'));
    expect(result.current.data).toBeNull();
    expect(result.current.loading).toBe(false);
  });

  it('retry runs the fetcher again', async () => {
    let calls = 0;
    const fetcher = vi.fn(async () => {
      calls += 1;
      if (calls === 1) {
        throw new Error('first attempt failed');
      }
      return 'second attempt';
    });
    const { result } = renderHook(() => useApi(fetcher));

    await waitFor(() => expect(result.current.error).toBe('first attempt failed'));
    act(() => result.current.retry());
    await waitFor(() => expect(result.current.data).toBe('second attempt'));
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('aborts the request when the window goes away', () => {
    let captured: AbortSignal | null = null;
    const fetcher = vi.fn((signal: AbortSignal) => {
      captured = signal;
      return new Promise<string>(() => {});
    });
    const { unmount } = renderHook(() => useApi(fetcher));

    expect(captured!.aborted).toBe(false);
    unmount();
    expect(captured!.aborted).toBe(true);
  });

  it('ignores a response that lands after unmount', async () => {
    let resolve: (value: string) => void = () => {};
    const fetcher = vi.fn(
      () =>
        new Promise<string>((r) => {
          resolve = r;
        }),
    );
    const { unmount } = renderHook(() => useApi(fetcher));
    unmount();

    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    await act(async () => {
      resolve('too late');
    });
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });
});
