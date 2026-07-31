// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import MapWindow from './Map';

afterEach(cleanup);

const PROJECTS = [
  {
    slug: 'esread',
    title: 'ESRead',
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    imagePath: '',
    altImage: '',
    languages: ['C++', 'ESP-IDF'],
    links: [],
  },
  {
    slug: 'worldmap',
    title: 'WorldMap',
    startYear: 2024,
    endYear: 2024,
    shortDescription: 's',
    longDescription: 'l',
    imagePath: '',
    altImage: '',
    languages: ['Python'],
    links: [],
  },
];

beforeEach(() => {
  // jsdom has no 2d context, and the component already skips drawing without one
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify(PROJECTS), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        }),
    ),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('MapWindow', () => {
  it('lists every project and technology as a real control', async () => {
    render(<MapWindow selection={null} onSelect={vi.fn()} />);
    await screen.findByRole('button', { name: /ESRead/ });
    for (const label of ['ESRead', 'WorldMap', 'C++', 'ESP-IDF', 'Python']) {
      expect(
        screen.getByRole('button', {
          name: new RegExp(label.replace('+', '\\+')),
        }),
      ).toBeDefined();
    }
  });

  it('hides the canvas from screen readers', async () => {
    const { container } = render(
      <MapWindow selection={null} onSelect={vi.fn()} />,
    );
    await screen.findByRole('button', { name: /ESRead/ });
    expect(container.querySelector('canvas')?.getAttribute('aria-hidden')).toBe(
      'true',
    );
  });

  it('selects a project from the list', async () => {
    const onSelect = vi.fn();
    render(<MapWindow selection={null} onSelect={onSelect} />);
    fireEvent.click(await screen.findByRole('button', { name: /ESRead/ }));
    expect(onSelect).toHaveBeenCalledWith({ kind: 'project', id: 'esread' });
  });

  it('selects a technology by its slug, not its label', async () => {
    const onSelect = vi.fn();
    render(<MapWindow selection={null} onSelect={onSelect} />);
    fireEvent.click(await screen.findByRole('button', { name: /C\+\+/ }));
    expect(onSelect).toHaveBeenCalledWith({ kind: 'tech', id: 'cpp' });
  });

  it('clears the selection when the selected node is clicked again', async () => {
    const onSelect = vi.fn();
    render(
      <MapWindow
        selection={{ kind: 'project', id: 'esread' }}
        onSelect={onSelect}
      />,
    );
    fireEvent.click(await screen.findByRole('button', { name: /ESRead/ }));
    expect(onSelect).toHaveBeenCalledWith(null);
  });

  it('marks the selected node pressed', async () => {
    render(
      <MapWindow
        selection={{ kind: 'tech', id: 'python' }}
        onSelect={vi.fn()}
      />,
    );
    const python = await screen.findByRole('button', { name: /Python/ });
    expect(python.getAttribute('aria-pressed')).toBe('true');
    expect(
      screen
        .getByRole('button', { name: /ESRead/ })
        .getAttribute('aria-pressed'),
    ).toBe('false');
  });

  it('shows an error with a retry when the fetch fails', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 500 })),
    );
    render(<MapWindow selection={null} onSelect={vi.fn()} />);
    await waitFor(() => expect(screen.getByRole('alert')).toBeDefined());
    expect(screen.getByRole('button', { name: /try again/ })).toBeDefined();
  });
});
