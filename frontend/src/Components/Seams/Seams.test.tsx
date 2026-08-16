// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Seams from './Seams';
import { DEFAULT_COLUMNS, seams as seamsOf } from '../../wm/grid';

afterEach(cleanup);

const CONTAINER = { w: 1000, h: 800 };
const COLUMN = 'width of column 1';
const ROW = 'height of window 1 in column 1';

function setup() {
  const onResize = vi.fn();
  const ref = { current: document.createElement('div') };
  render(
    <Seams
      seams={seamsOf(DEFAULT_COLUMNS)}
      container={CONTAINER}
      containerRef={ref}
      onResize={onResize}
    />,
  );
  return onResize;
}

describe('Seams', () => {
  it('gives every seam a separator with its range', () => {
    setup();
    const columns = screen.getByRole('separator', { name: COLUMN });
    expect(columns.getAttribute('aria-orientation')).toBe('vertical');
    expect(columns.getAttribute('aria-valuenow')).toBe('50');
    expect(columns.getAttribute('aria-valuemin')).toBe('15');
    expect(columns.getAttribute('aria-valuemax')).toBe('85');
  });

  it('steps a column seam with left and right', () => {
    const onResize = setup();
    const columns = screen.getByRole('separator', { name: COLUMN });

    fireEvent.keyDown(columns, { key: 'ArrowRight' });
    expect(onResize).toHaveBeenCalledWith('col:0', 0.52);

    fireEvent.keyDown(columns, { key: 'ArrowLeft' });
    expect(onResize).toHaveBeenCalledWith('col:0', 0.48);
  });

  it('ignores the axis a seam does not move on', () => {
    const onResize = setup();
    fireEvent.keyDown(screen.getByRole('separator', { name: COLUMN }), {
      key: 'ArrowDown',
    });
    expect(onResize).not.toHaveBeenCalled();
  });

  it('steps a row seam with up and down', () => {
    const onResize = setup();
    fireEvent.keyDown(screen.getByRole('separator', { name: ROW }), {
      key: 'ArrowDown',
    });
    expect(onResize.mock.calls[0][0]).toBe('row:0:0');
    expect(onResize.mock.calls[0][1]).toBeCloseTo(1 / 3 + 0.02);
  });

  it('sends a seam to its limits with home and end', () => {
    const onResize = setup();
    const columns = screen.getByRole('separator', { name: COLUMN });

    fireEvent.keyDown(columns, { key: 'Home' });
    expect(onResize.mock.calls[0][1]).toBeCloseTo(0.15);

    fireEvent.keyDown(columns, { key: 'End' });
    expect(onResize.mock.calls[1][1]).toBeCloseTo(0.85);
  });

  it('steps a row seam as far as the whole column can give', () => {
    const onResize = setup();
    fireEvent.keyDown(screen.getByRole('separator', { name: ROW }), {
      key: 'End',
    });
    // past its own neighbour, stopping with both windows below it at the minimum
    expect(onResize.mock.calls[0][1]).toBeCloseTo(1 - 2 * 0.12);
  });
});
