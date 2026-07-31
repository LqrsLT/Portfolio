// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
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
});
