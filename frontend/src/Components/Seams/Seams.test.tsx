// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Seams from './Seams';
import { BASE_WINDOWS, seamsFor } from '../../wm/seams';

afterEach(cleanup);

const CONTAINER = { w: 1000, h: 800 };

function setup() {
  const onResize = vi.fn();
  const ref = { current: document.createElement('div') };
  render(
    <Seams
      seams={seamsFor(BASE_WINDOWS)}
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
    const columns = screen.getByRole('separator', {
      name: 'width of the left column',
    });
    expect(columns.getAttribute('aria-orientation')).toBe('vertical');
    expect(columns.getAttribute('aria-valuenow')).toBe('50');
    expect(columns.getAttribute('aria-valuemin')).toBe('20');
    expect(columns.getAttribute('aria-valuemax')).toBe('80');
  });

  it('steps a column seam with left and right', () => {
    const onResize = setup();
    const columns = screen.getByRole('separator', {
      name: 'width of the left column',
    });

    fireEvent.keyDown(columns, { key: 'ArrowRight' });
    expect(onResize).toHaveBeenCalledWith('columns', 0.52);

    fireEvent.keyDown(columns, { key: 'ArrowLeft' });
    expect(onResize).toHaveBeenCalledWith('columns', 0.48);
  });

  it('ignores the axis a seam does not move on', () => {
    const onResize = setup();
    fireEvent.keyDown(
      screen.getByRole('separator', { name: 'width of the left column' }),
      { key: 'ArrowDown' },
    );
    expect(onResize).not.toHaveBeenCalled();
  });

  it('steps a row seam with up and down', () => {
    const onResize = setup();
    fireEvent.keyDown(
      screen.getByRole('separator', { name: 'height of the top left window' }),
      {
        key: 'ArrowDown',
      },
    );
    expect(onResize).toHaveBeenCalledWith('left-top', 0.44);
  });

  it('sends a seam to its limits with home and end', () => {
    const onResize = setup();
    const columns = screen.getByRole('separator', {
      name: 'width of the left column',
    });

    fireEvent.keyDown(columns, { key: 'Home' });
    expect(onResize).toHaveBeenCalledWith('columns', 0.2);

    fireEvent.keyDown(columns, { key: 'End' });
    expect(onResize).toHaveBeenCalledWith('columns', 0.8);
  });

  it('will not step a seam past its neighbour', () => {
    const onResize = vi.fn();
    const ref = { current: document.createElement('div') };
    render(
      <Seams
        seams={seamsFor(BASE_WINDOWS, { 'left-top': 0.57 })}
        container={CONTAINER}
        containerRef={ref}
        onResize={onResize}
      />,
    );
    fireEvent.keyDown(
      screen.getByRole('separator', { name: 'height of the top left window' }),
      {
        key: 'ArrowDown',
      },
    );
    // left-bottom sits at 0.7 and wants 0.12 of room, so about stops at 0.58
    expect(onResize).toHaveBeenCalledWith('left-top', 0.58);
  });
});
