import { describe, expect, it, vi } from 'vitest';
import { popOut, popUrl, readPopMode } from './popout';

function fakeWindow(opened: Window | null) {
  return {
    location: { pathname: '/', search: '' } as Location,
    open: vi.fn(() => opened),
  } as unknown as Window;
}

describe('popUrl', () => {
  it('keeps the path and adds the pop parameter', () => {
    const location = { pathname: '/', search: '' } as Location;
    expect(popUrl('map', location)).toBe('/?pop=map');
  });
});

describe('popOut', () => {
  it('opens a named window for a poppable window', () => {
    const target = fakeWindow({} as Window);
    expect(popOut('map', target)).toEqual({ ok: true });
    expect(target.open).toHaveBeenCalledWith(
      '/?pop=map',
      'wm-pop-map',
      expect.stringContaining('popup=yes'),
    );
  });

  it('reports a blocked popup instead of failing silently', () => {
    expect(popOut('terminal', fakeWindow(null))).toEqual({
      ok: false,
      reason: 'blocked',
    });
  });

  it('refuses a window that does not stand on its own', () => {
    const target = fakeWindow({} as Window);
    expect(popOut('cv', target)).toEqual({ ok: false, reason: 'not-poppable' });
    expect(target.open).not.toHaveBeenCalled();
  });
});

describe('readPopMode', () => {
  it('reads a poppable window id', () => {
    expect(readPopMode('?pop=map')).toBe('map');
    expect(readPopMode('?pop=terminal')).toBe('terminal');
  });

  it('ignores a window that is not poppable', () => {
    expect(readPopMode('?pop=cv')).toBeNull();
  });

  it('ignores nonsense and an absent parameter', () => {
    expect(readPopMode('?pop=../etc/passwd')).toBeNull();
    expect(readPopMode('?pop=')).toBeNull();
    expect(readPopMode('')).toBeNull();
    expect(readPopMode('?other=map')).toBeNull();
  });
});

describe('a project in its own window', () => {
  it('pops a project out by its slug', () => {
    const target = fakeWindow({} as Window);
    expect(popOut('detail:esread', target)).toEqual({ ok: true });
    expect(target.open).toHaveBeenCalledWith(
      '/?pop=detail%3Aesread',
      'wm-pop-detail:esread',
      expect.stringContaining('popup=yes'),
    );
  });

  it('reads a project back out of the url', () => {
    expect(readPopMode('?pop=detail:esread')).toBe('detail:esread');
    expect(readPopMode('?pop=detail%3Aesread')).toBe('detail:esread');
  });

  it('refuses a slug that is not shaped like one', () => {
    expect(readPopMode('?pop=detail:../etc/passwd')).toBeNull();
    expect(readPopMode('?pop=detail:')).toBeNull();
    expect(readPopMode('?pop=detail:<script>')).toBeNull();
  });
});
