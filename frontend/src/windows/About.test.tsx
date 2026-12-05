// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import About from './About';

// never settles, so the window stays in its loading state
vi.mock('../api/client', () => ({
  fetchAbout: () => new Promise(() => {}),
}));

afterEach(cleanup);

describe('About while loading', () => {
  // the phone stack shifts if this is shorter than the intro it stands in for
  it('reserves twenty lines for the intro', () => {
    const { container } = render(<About />);
    const skeleton = container.querySelector(
      '[aria-hidden="true"].leading-relaxed',
    );
    expect(skeleton?.children).toHaveLength(20);
  });
});
