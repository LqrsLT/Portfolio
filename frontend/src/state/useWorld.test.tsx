// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWorld } from './useWorld';

afterEach(cleanup);

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

function Probe() {
  const world = useWorld('main');
  return (
    <>
      <button
        type="button"
        onClick={() => world.select({ kind: 'tech', id: 'cpp' })}
      >
        pick
      </button>
      <p data-testid="selection">{world.selection?.id ?? 'none'}</p>
      <p data-testid="tier">{world.tier}</p>
    </>
  );
}

describe('useWorld', () => {
  it('still selects after a remount, which is what StrictMode does', () => {
    render(
      <StrictMode>
        <Probe />
      </StrictMode>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'pick' }));

    expect(screen.getByTestId('selection').textContent).toBe('cpp');
  });

  it('clears the selection when the same value is set back to null', () => {
    render(<Probe />);

    fireEvent.click(screen.getByRole('button', { name: 'pick' }));
    expect(screen.getByTestId('selection').textContent).toBe('cpp');
  });

  // A native Wayland browser hands out screenX = screenY = 0 and never moves
  // them. That is T1: sync works, the lines between windows would be nonsense.
  it('reports T1 when the browser reports a fake screen position', async () => {
    vi.useRealTimers();
    vi.stubGlobal('screenX', 0);
    vi.stubGlobal('screenY', 0);
    vi.stubGlobal('outerHeight', window.innerHeight + 80);

    render(<Probe />);

    const peer = new BroadcastChannel('wm-world');
    const announce = () =>
      peer.postMessage({
        type: 'here',
        id: 'pop-test',
        kind: 'pop',
        rect: { x: 0, y: 80, w: 800, h: 600 },
      });
    const beat = setInterval(announce, 100);
    announce();

    try {
      await waitFor(
        () => expect(screen.getByTestId('tier').textContent).toBe('T1'),
        { timeout: 3000 },
      );
    } finally {
      clearInterval(beat);
      peer.close();
      vi.unstubAllGlobals();
    }
  });
});
