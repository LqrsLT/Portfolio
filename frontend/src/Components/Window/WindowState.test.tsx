// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ListSkeleton, WindowError, WindowSkeleton } from './WindowState';

// auto cleanup only registers when vitest runs with globals, which this project
// does not, so unmount between tests by hand
afterEach(cleanup);

describe('WindowSkeleton', () => {
  it('is hidden from screen readers', () => {
    const { container } = render(<WindowSkeleton lines={2} />);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('draws the number of lines it was asked for', () => {
    const { container } = render(<WindowSkeleton lines={4} />);
    expect(container.firstElementChild?.children).toHaveLength(4);
  });
});

describe('ListSkeleton', () => {
  it('draws one bordered row per expected list item, hidden from screen readers', () => {
    const { container } = render(<ListSkeleton rows={6} />);
    const list = container.firstElementChild;
    expect(list?.getAttribute('aria-hidden')).toBe('true');
    expect(list?.children).toHaveLength(6);
  });
});

describe('WindowError', () => {
  it('announces itself and shows the message', () => {
    render(
      <WindowError
        message="Could not load this right now."
        onRetry={() => {}}
      />,
    );
    expect(screen.getByRole('alert').textContent).toContain(
      'Could not load this right now.',
    );
  });

  it('calls back when the retry button is used', () => {
    const onRetry = vi.fn();
    render(<WindowError message="nope" onRetry={onRetry} />);
    screen.getByRole('button', { name: /try again/i }).click();
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
