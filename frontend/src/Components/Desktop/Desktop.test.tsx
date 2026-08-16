// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Desktop from './Desktop';

afterEach(cleanup);

function fixture(slug: string, title: string) {
  return {
    slug,
    kind: 'project',
    company: null,
    title,
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    skills: [{ slug: 'cpp', name: 'C++', kind: 'language' }],
    links: [],
  };
}

const PROJECTS = [
  fixture('esread', 'ESRead'),
  fixture('escam', 'ESCam'),
  fixture('flux', 'Flux'),
  fixture('worldmap', 'WorldMap'),
];

// Everything the real channel does, minus the task queue.
class FakeChannel {
  static buses = new Map<string, Set<FakeChannel>>();
  static sent: { name: string; data: unknown }[] = [];
  onmessage: ((event: { data: unknown }) => void) | null = null;
  private bus: Set<FakeChannel>;

  constructor(readonly name: string) {
    this.bus = FakeChannel.buses.get(name) ?? new Set();
    FakeChannel.buses.set(name, this.bus);
    this.bus.add(this);
  }

  postMessage(data: unknown) {
    FakeChannel.sent.push({ name: this.name, data });
    for (const peer of this.bus) {
      if (peer !== this) {
        peer.onmessage?.({ data });
      }
    }
  }

  close() {
    this.bus.delete(this);
  }
}

function api(path: string) {
  if (path.includes('projects')) {
    return PROJECTS;
  }
  if (path.includes('about')) {
    return { text: 'hello' };
  }
  if (path.includes('skills')) {
    return [];
  }
  return { summary: '', experience: [], education: [], contact: null };
}

beforeEach(() => {
  FakeChannel.buses.clear();
  FakeChannel.sent = [];
  vi.stubGlobal('BroadcastChannel', FakeChannel);

  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query.includes('min-width'),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));

  vi.stubGlobal(
    'ResizeObserver',
    class {
      constructor(private readonly cb: ResizeObserverCallback) {}
      observe() {
        this.cb(
          [
            {
              contentRect: { width: 1400, height: 900 },
            } as ResizeObserverEntry,
          ],
          this as unknown as ResizeObserver,
        );
      }
      unobserve() {}
      disconnect() {}
    },
  );

  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      return new Response(JSON.stringify(api(String(url))), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );

  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
  vi.stubGlobal('requestAnimationFrame', (fn: FrameRequestCallback) => {
    fn(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  clock = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => clock);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
  window.localStorage.clear();
  // @ts-expect-error jsdom never had it, so putting it back means taking it away
  delete document.elementFromPoint;
});

// A second window, announcing itself the way a popped one would.
function joinPeer(id = 'pop-test', held: string[] = ['detail:flux']) {
  const channel = new FakeChannel('wm-world');
  channel.postMessage({
    type: 'here',
    id,
    kind: 'pop',
    rect: { x: 900, y: 0, w: 800, h: 600 },
    held,
  });
  return channel;
}

function tosses() {
  return FakeChannel.sent.filter((m) => m.name === 'wm-toss');
}

// Drop the card on a named window instead of aiming at one.
function dropOnTarget(row: HTMLElement) {
  fireEvent.pointerDown(row, {
    clientX: 100,
    clientY: 100,
    button: 0,
    pointerId: 1,
  });
  clock += 40;
  fireEvent.pointerMove(row, { clientX: 300, clientY: 300, pointerId: 1 });

  const target = document.querySelector('[data-toss-target]');
  if (!target) {
    throw new Error('no drop target was offered');
  }
  // jsdom lays nothing out and has no elementFromPoint, so it is told what is there
  document.elementFromPoint = vi.fn(() => target) as typeof document.elementFromPoint;

  clock += 200;
  fireEvent.pointerUp(row, { clientX: 900, clientY: 300, pointerId: 1 });
}

// A flick has to take time, and jsdom's clock does not move on its own.
let clock = 0;
function flick(row: HTMLElement) {
  fireEvent.pointerDown(row, {
    clientX: 100,
    clientY: 100,
    button: 0,
    pointerId: 1,
  });
  clock += 40;
  fireEvent.pointerMove(row, { clientX: 400, clientY: 100, pointerId: 1 });
  fireEvent.pointerUp(row, { clientX: 400, clientY: 100, pointerId: 1 });
}

describe('a popped project window', () => {
  function throwAt(slug: string) {
    const channel = new FakeChannel('wm-toss');
    const announced = FakeChannel.sent.find(
      (m) =>
        m.name === 'wm-world' && (m.data as { type: string }).type === 'here',
    );
    channel.postMessage({
      type: 'toss',
      from: 'main',
      to: (announced?.data as { id: string }).id,
      slug,
      edge: 'left',
      at: 0.5,
      speed: 1,
      flightMs: 0,
    });
  }

  it('holds no more than the grid would, dropping the oldest', async () => {
    window.history.replaceState(null, '', '/?pop=detail:esread');
    render(<Desktop />);
    await screen.findByText('ESRead');

    // one at a time: the shelf catches one throw, then is ready for the next
    for (const [slug, title] of [
      ['escam', 'ESCam'],
      ['flux', 'Flux'],
      ['worldmap', 'WorldMap'],
    ]) {
      throwAt(slug);
      await waitFor(() => expect(screen.getByText(title)).toBeDefined());
    }
    // four were asked for, the first one out is gone
    expect(screen.queryByText('ESRead')).toBeNull();
    expect(screen.getByText('ESCam')).toBeDefined();
    expect(screen.getByText('Flux')).toBeDefined();
  });

  it('throws a project back out, grabbed by its title bar', async () => {
    window.history.replaceState(null, '', '/?pop=detail:esread');
    render(<Desktop />);
    joinPeer('main-test', []);
    await screen.findByText('ESRead');

    // the title bar is the handle, the way a real window manager works
    const header = document.querySelector('header');
    expect(header).not.toBeNull();

    fireEvent.pointerDown(header!, {
      clientX: 100,
      clientY: 100,
      button: 0,
      pointerId: 1,
    });
    clock += 40;
    fireEvent.pointerMove(header!, { clientX: 300, clientY: 300, pointerId: 1 });

    const target = document.querySelector('[data-toss-target]');
    expect(target).not.toBeNull();
    document.elementFromPoint = vi.fn(
      () => target,
    ) as typeof document.elementFromPoint;

    clock += 200;
    fireEvent.pointerUp(header!, { clientX: 900, clientY: 300, pointerId: 1 });

    expect(tosses()).toHaveLength(1);
    expect((tosses()[0].data as { slug: string }).slug).toBe('esread');
    // it left this shelf on the way out
    await waitFor(() => expect(screen.queryByText('ESRead')).toBeNull());
  });

  it('collects the projects thrown at it instead of swapping them', async () => {
    window.history.replaceState(null, '', '/?pop=detail:esread');
    render(<Desktop />);
    await screen.findByText('ESRead');

    const channel = new FakeChannel('wm-toss');
    const peers = [...(FakeChannel.buses.get('wm-world') ?? [])];
    expect(peers.length).toBeGreaterThan(0);

    // whoever is listening in this window is the one to throw at
    const announced = FakeChannel.sent.find(
      (m) => m.name === 'wm-world' && (m.data as { type: string }).type === 'here',
    );
    const to = (announced?.data as { id: string }).id;

    channel.postMessage({
      type: 'toss',
      from: 'main',
      to,
      slug: 'escam',
      edge: 'left',
      at: 0.5,
      speed: 1,
      flightMs: 0,
    });

    await waitFor(() => expect(screen.getByText('ESCam')).toBeDefined());
    // the one it opened with is still there
    expect(screen.getByText('ESRead')).toBeDefined();
  });
});

describe('not offering a window that is already open', () => {
  it('drops the pop out button for a project another window holds', async () => {
    render(<Desktop />);
    await screen.findAllByRole('button', { name: /ESRead/ });

    expect(
      screen.getByRole('button', { name: /open ESRead in its own window/ }),
    ).toBeDefined();

    joinPeer('pop-test', ['detail:esread']);

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /open ESRead in its own window/ }),
      ).toBeNull(),
    );
  });

  it('leaves the other projects alone', async () => {
    render(<Desktop />);
    await screen.findAllByRole('button', { name: /ESRead/ });
    joinPeer('pop-test', ['detail:esread']);

    await waitFor(() =>
      expect(
        screen.queryByRole('button', { name: /open ESRead in its own window/ }),
      ).toBeNull(),
    );
    // a project window being open says nothing about the others
    expect(
      screen.getByRole('button', { name: /open ESCam in its own window/ }),
    ).toBeDefined();
  });
});

describe('hints', () => {
  it('stays quiet until there is a second window to throw to', async () => {
    render(<Desktop />);
    await screen.findAllByRole('button', { name: /ESRead/ });

    expect(screen.queryByRole('note')).toBeNull();
  });

  it('offers the tip once a second window is open, and drops it when dismissed', async () => {
    render(<Desktop />);
    joinPeer();
    await screen.findAllByRole('button', { name: /ESRead/ });

    const note = await screen.findByRole('note');
    expect(note.textContent).toMatch(/drag a project onto another window/);

    fireEvent.click(screen.getByRole('button', { name: /dismiss this tip/ }));
    expect(screen.queryByRole('note')).toBeNull();
  });

  it('does not offer a tip that has already been seen', async () => {
    window.localStorage.setItem('wm.hints.v1', '["throw"]');
    render(<Desktop />);
    joinPeer();
    await screen.findAllByRole('button', { name: /ESRead/ });

    expect(screen.queryByRole('note')).toBeNull();
  });
});

describe('the url', () => {
  it('opens a deep linked project and then lets the url go', async () => {
    window.location.hash = '#esread';
    render(<Desktop />);

    await waitFor(() =>
      expect(screen.getAllByText('ESRead').length).toBeGreaterThan(1),
    );
    expect(window.location.hash).toBe('');
  });

  it('does not write the open project back into the url', async () => {
    render(<Desktop />);
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    fireEvent.click(row);

    await waitFor(() => expect(screen.getAllByText('ESRead').length).toBeGreaterThan(1));
    expect(window.location.hash).toBe('');
  });
});

describe('throwing a project out of the desktop', () => {
  it('shows the card while a project row is dragged', async () => {
    render(<Desktop />);
    joinPeer();
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    fireEvent.pointerDown(row, {
      clientX: 100,
      clientY: 100,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(row, { clientX: 200, clientY: 100, pointerId: 1 });

    await waitFor(() =>
      expect(
        document.querySelector('[aria-hidden="true"].fixed')?.textContent,
      ).toBe('ESRead'),
    );
  });

  it('throws the project when the browser knows where its windows are', async () => {
    // a machine that reports real screen coordinates, so the throw can be aimed
    vi.stubGlobal('screenX', 40);
    vi.stubGlobal('screenY', 40);
    render(<Desktop />);
    joinPeer();
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    flick(row);

    expect(tosses()).toHaveLength(1);
    const toss = tosses()[0].data as { slug: string; edge: string };
    expect(toss.slug).toBe('esread');
    expect(toss.edge).toBe('left');
  });

  // The case a native Wayland browser lands in: two windows that talk, but a
  // screen position that is a lie, so there is no direction to aim in.
  it('cannot aim when the browser reports a fake screen position', async () => {
    vi.stubGlobal('screenX', 0);
    vi.stubGlobal('screenY', 0);
    render(<Desktop />);
    const peer = joinPeer();
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    // let the tier heuristic collect its samples, all of them stuck at zero
    for (let i = 0; i < 6; i += 1) {
      await new Promise((r) => setTimeout(r, 260));
      peer.postMessage({
        type: 'here',
        id: 'pop-test',
        kind: 'pop',
        rect: { x: 900, y: 0, w: 800, h: 600 },
        holds: 'detail:flux',
      });
    }

    flick(row);

    expect(tosses()).toEqual([]);
  }, 10000);

  it('offers the other windows to drop on, and throws to the one chosen', async () => {
    vi.stubGlobal('screenX', 0);
    vi.stubGlobal('screenY', 0);
    render(<Desktop />);
    joinPeer('pop-test', ['detail:flux']);
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    dropOnTarget(row);

    expect(tosses()).toHaveLength(1);
    expect((tosses()[0].data as { slug: string }).slug).toBe('esread');
  });

  it('names the windows it can throw to while dragging', async () => {
    render(<Desktop />);
    joinPeer('pop-test', ['detail:flux']);
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    fireEvent.pointerDown(row, {
      clientX: 100,
      clientY: 100,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(row, { clientX: 300, clientY: 100, pointerId: 1 });

    await waitFor(() =>
      expect(document.querySelector('[data-toss-target]')?.textContent).toBe(
        'flux',
      ),
    );
  });

  it('does nothing at all when no other window is open', async () => {
    render(<Desktop />);
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    fireEvent.pointerDown(row, {
      clientX: 100,
      clientY: 100,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerMove(row, { clientX: 300, clientY: 100, pointerId: 1 });
    fireEvent.pointerUp(row, { clientX: 300, clientY: 100, pointerId: 1 });

    expect(tosses()).toEqual([]);
  });
});

describe('the terminal', () => {
  it('is closed until the bar button opens it, and closes again', async () => {
    render(<Desktop />);
    await screen.findByLabelText('about');
    expect(screen.queryByLabelText('terminal')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'open the terminal' }));
    await waitFor(() => expect(screen.getByLabelText('terminal')).toBeDefined());

    fireEvent.click(screen.getByRole('button', { name: 'close the terminal' }));
    await waitFor(() => expect(screen.queryByLabelText('terminal')).toBeNull());
  });

  it('closes from its own title bar too', async () => {
    render(<Desktop />);
    await screen.findByLabelText('about');
    fireEvent.click(screen.getByRole('button', { name: 'open the terminal' }));
    await waitFor(() => expect(screen.getByLabelText('terminal')).toBeDefined());

    fireEvent.click(screen.getByRole('button', { name: 'close terminal' }));
    await waitFor(() => expect(screen.queryByLabelText('terminal')).toBeNull());
  });
});

describe('opening and closing a project', () => {
  async function open(name: RegExp) {
    const row = (await screen.findAllByRole('button', { name }))[0];
    fireEvent.click(row);
  }

  // the wrapper the window sits in is what carries the leaving state
  function wrapperOf(title: string) {
    return screen.getByLabelText(title).parentElement as HTMLElement;
  }

  it('gives a second project its own window instead of swapping the content', async () => {
    render(<Desktop />);
    await open(/ESRead/);
    await screen.findByLabelText('esread');

    await open(/ESCam/);
    await screen.findByLabelText('escam');

    // both are up, so the second one arriving reads as a window, not an edit
    expect(screen.getByLabelText('esread')).toBeDefined();
  });

  it('un-draws a closed project before the grid takes its space back', async () => {
    render(<Desktop />);
    await open(/ESRead/);
    await screen.findByLabelText('esread');

    fireEvent.click(screen.getByRole('button', { name: 'close esread' }));

    // still up, on its way out, and out of reach while it leaves
    expect(wrapperOf('esread').className).toMatch(/wm-window-closing/);
    expect(wrapperOf('esread').className).toMatch(/pointer-events-none/);

    await waitFor(() => expect(screen.queryByLabelText('esread')).toBeNull());
  });

  it('leaves the projects that stay open alone', async () => {
    render(<Desktop />);
    await open(/ESRead/);
    await screen.findByLabelText('esread');
    await open(/ESCam/);
    await screen.findByLabelText('escam');

    fireEvent.click(screen.getByRole('button', { name: 'close escam' }));

    expect(wrapperOf('esread').className).not.toMatch(/wm-window-closing/);
    await waitFor(() => expect(screen.queryByLabelText('escam')).toBeNull());
    expect(screen.getByLabelText('esread')).toBeDefined();
  });

  it('closes on escape too, the same way', async () => {
    render(<Desktop />);
    await open(/ESRead/);
    const detail = await screen.findByLabelText('esread');

    fireEvent.keyDown(detail, { key: 'Escape' });

    expect(wrapperOf('esread').className).toMatch(/wm-window-closing/);
    await waitFor(() => expect(screen.queryByLabelText('esread')).toBeNull());
  });
});

describe('the opening cascade', () => {
  // the delay lives on the wrapper the window sits in
  function delayOf(title: string) {
    const section = screen.getAllByLabelText(title)[0];
    const wrapper = section.parentElement as HTMLElement;
    return wrapper.style.getPropertyValue('--wm-stagger');
  }

  it('cascades the windows that are up when the desktop paints', async () => {
    render(<Desktop />);
    await screen.findByLabelText('about');

    expect(delayOf('about')).toBe('0ms');
    expect(delayOf('projects')).toBe('120ms');
    expect(delayOf('skills')).toBe('240ms');
  });

  it('draws a project opened later with no delay at all', async () => {
    render(<Desktop />);
    const row = (await screen.findAllByRole('button', { name: /ESRead/ }))[0];

    fireEvent.click(row);

    await waitFor(() =>
      expect(screen.getAllByText('ESRead').length).toBeGreaterThan(1),
    );
    // a detail window is labelled by its slug
    expect(delayOf('esread')).toBe('0ms');
    // and the cascade the desktop came up with is untouched
    expect(delayOf('skills')).toBe('240ms');
  });
});
