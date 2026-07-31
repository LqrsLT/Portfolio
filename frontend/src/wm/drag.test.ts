// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  clampSize,
  clampToContainer,
  dragTo,
  MIN_WINDOW,
  resizeTo,
  startsDrag,
} from './drag';

const SIZE = { w: 200, h: 100 };
const CONTAINER = { w: 1000, h: 600 };

describe('clampToContainer', () => {
  it('leaves a position inside the container alone', () => {
    expect(clampToContainer({ x: 300, y: 200 }, SIZE, CONTAINER)).toEqual({
      x: 300,
      y: 200,
    });
  });

  it('stops the window at the left and top edges', () => {
    expect(clampToContainer({ x: -50, y: -10 }, SIZE, CONTAINER)).toEqual({
      x: 0,
      y: 0,
    });
  });

  it('stops the window at the right and bottom edges', () => {
    expect(clampToContainer({ x: 9999, y: 9999 }, SIZE, CONTAINER)).toEqual({
      x: 800,
      y: 500,
    });
  });

  it('pins a window bigger than its container to the origin', () => {
    expect(
      clampToContainer({ x: 40, y: 40 }, { w: 1200, h: 800 }, CONTAINER),
    ).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe('dragTo', () => {
  const origin = { pointer: { x: 500, y: 300 }, window: { x: 100, y: 100 } };

  it('moves the window by the pointer delta', () => {
    expect(dragTo(origin, { x: 560, y: 340 }, SIZE, CONTAINER)).toEqual({
      x: 160,
      y: 140,
    });
  });

  it('clamps a drag that leaves the container', () => {
    expect(dragTo(origin, { x: 0, y: 0 }, SIZE, CONTAINER)).toEqual({
      x: 0,
      y: 0,
    });
  });
});

describe('startsDrag', () => {
  it('drags from the bar itself', () => {
    const header = document.createElement('header');
    expect(startsDrag(header)).toBe(true);
  });

  it('does not drag from a button on the bar, that is a click', () => {
    const header = document.createElement('header');
    const button = document.createElement('button');
    header.append(button);
    expect(startsDrag(button)).toBe(false);
  });

  it('does not drag from an icon inside that button either', () => {
    const header = document.createElement('header');
    const button = document.createElement('button');
    const icon = document.createElement('svg');
    button.append(icon);
    header.append(button);
    expect(startsDrag(icon)).toBe(false);
  });
});

describe('clampSize', () => {
  it('leaves a workable size alone', () => {
    expect(clampSize({ w: 400, h: 300 }, CONTAINER)).toEqual({
      w: 400,
      h: 300,
    });
  });

  it('refuses to shrink a window into nothing', () => {
    expect(clampSize({ w: 10, h: 10 }, CONTAINER)).toEqual(MIN_WINDOW);
  });

  it('stops at the container', () => {
    expect(clampSize({ w: 9999, h: 9999 }, CONTAINER)).toEqual(CONTAINER);
  });
});

describe('resizeTo', () => {
  const origin = { pointer: { x: 500, y: 300 }, size: { w: 400, h: 200 } };
  const pos = { x: 100, y: 100 };

  it('grows the window by the pointer delta', () => {
    expect(resizeTo(origin, { x: 560, y: 340 }, pos, CONTAINER)).toEqual({
      w: 460,
      h: 240,
    });
  });

  it('shrinks it no further than the minimum', () => {
    expect(resizeTo(origin, { x: 0, y: 0 }, pos, CONTAINER)).toEqual(
      MIN_WINDOW,
    );
  });

  // the window sits 100 in, so it may only reach 900 by 500
  it('stops at the edge the window would run into', () => {
    expect(resizeTo(origin, { x: 5000, y: 5000 }, pos, CONTAINER)).toEqual({
      w: 900,
      h: 500,
    });
  });
});
