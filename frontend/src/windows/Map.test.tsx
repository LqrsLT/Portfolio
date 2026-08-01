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
    kind: 'project',
    company: null,
    title: 'ESRead',
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    skills: [
      { slug: 'cpp', name: 'C++', kind: 'language' },
      { slug: 'esp-idf', name: 'ESP-IDF', kind: 'tool' },
    ],
    links: [],
  },
  {
    slug: 'worldmap',
    kind: 'project',
    company: null,
    title: 'WorldMap',
    startYear: 2024,
    endYear: 2024,
    shortDescription: 's',
    longDescription: 'l',
    skills: [{ slug: 'python', name: 'Python', kind: 'language' }],
    links: [],
  },
];

const BOX = { w: 800, h: 400 };

// jsdom has neither a 2d context nor a ResizeObserver, so the test supplies both
// and can then assert what the component drew.
function fakeContext() {
  return {
    canvas: null,
    clearRect: vi.fn(),
    beginPath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    stroke: vi.fn(),
    arc: vi.fn(),
    fill: vi.fn(),
    fillText: vi.fn(),
    scale: vi.fn(),
    // the real thing measures the mono font, 6px a character is close enough
    measureText: (text: string) => ({ width: text.length * 6 }),
  };
}

let ctx = fakeContext();

beforeEach(() => {
  ctx = fakeContext();
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
    ctx as unknown as CanvasRenderingContext2D,
  );
  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly callback: ResizeObserverCallback) {}
      observe() {
        this.callback(
          [{ contentRect: BOX } as unknown as ResizeObserverEntry],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    fn(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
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

  it('draws the graph once the fetch has finished', async () => {
    render(<MapWindow selection={null} onSelect={vi.fn()} />);
    await screen.findByRole('button', { name: /ESRead/ });

    // a node per project and per technology, an edge per pair
    await waitFor(() => expect(ctx.arc.mock.calls.length).toBe(5));
    expect(ctx.lineTo.mock.calls.length).toBe(3);
    expect(ctx.fillText.mock.calls.map((call) => call[0])).toContain('ESRead');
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
