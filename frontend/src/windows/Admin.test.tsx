// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Admin from './Admin';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

// not signed in, so the window shows the login form
function serve(login: () => Response) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      if (path === '/api/admin/me') {
        return new Response('{"error":"not signed in"}', { status: 401 });
      }
      if (path === '/api/admin/login') {
        return login();
      }
      return new Response('[]');
    }),
  );
}

function loginBody() {
  const call = vi
    .mocked(fetch)
    .mock.calls.find(([path]) => path === '/api/admin/login');
  return call ? JSON.parse(String(call[1]?.body)) : null;
}

describe('admin log in form', () => {
  beforeEach(() => {
    serve(() => new Response('{"ok":true}'));
  });

  it('has a labelled code field made for one time codes', async () => {
    render(<Admin />);
    const code = await screen.findByLabelText('code');

    expect(code.getAttribute('inputmode')).toBe('numeric');
    expect(code.getAttribute('autocomplete')).toBe('one-time-code');
    expect(code.getAttribute('pattern')).toBe('[0-9]{6}');
    expect(code.hasAttribute('required')).toBe(true);
  });

  it('only keeps digits in the code', async () => {
    render(<Admin />);
    const code = await screen.findByLabelText('code');

    fireEvent.change(code, { target: { value: '12 34-56' } });
    expect((code as HTMLInputElement).value).toBe('123456');
  });

  it('keeps all six digits of a code pasted with a space', async () => {
    render(<Admin />);
    const code = await screen.findByLabelText('code');

    fireEvent.change(code, { target: { value: '123 456' } });
    expect((code as HTMLInputElement).value).toBe('123456');
    expect(code.hasAttribute('maxlength')).toBe(false);
  });

  it('sends the code with the name and password', async () => {
    render(<Admin />);

    fireEvent.change(await screen.findByLabelText('name'), {
      target: { value: 'lars' },
    });
    fireEvent.change(screen.getByLabelText('password'), {
      target: { value: 'pw' },
    });
    fireEvent.change(screen.getByLabelText('code'), {
      target: { value: '081804' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'sign in' }));

    await waitFor(() =>
      expect(loginBody()).toEqual({
        name: 'lars',
        password: 'pw',
        code: '081804',
      }),
    );
  });

  it('shows the neutral message when the login is refused', async () => {
    serve(() => new Response('{"error":"not signed in"}', { status: 401 }));
    render(<Admin />);

    fireEvent.change(await screen.findByLabelText('name'), {
      target: { value: 'lars' },
    });
    fireEvent.change(screen.getByLabelText('password'), {
      target: { value: 'pw' },
    });
    fireEvent.change(screen.getByLabelText('code'), {
      target: { value: '123456' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'sign in' }));

    expect((await screen.findByRole('alert')).textContent).toBe(
      'Those details did not work.',
    );
  });
});
