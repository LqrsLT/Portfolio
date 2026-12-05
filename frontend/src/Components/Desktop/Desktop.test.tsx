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

const CPP = { slug: 'cpp', name: 'C++', kind: 'language' };
const PYTHON = { slug: 'python', name: 'Python', kind: 'language' };
const JAVA = { slug: 'java', name: 'Java', kind: 'language' };

function fixture(slug: string, title: string, skills = [CPP]) {
  return {
    slug,
    kind: 'project',
    company: null,
    title,
    startYear: 2026,
    endYear: null,
    shortDescription: 's',
    longDescription: 'l',
    skills,
    links: [],
  };
}

const PROJECTS = [
  fixture('esread', 'ESRead'),
  fixture('escam', 'ESCam'),
  fixture('flux', 'Flux', [CPP, PYTHON]),
  fixture('worldmap', 'WorldMap'),
  {
    ...fixture('digitect', 'Backend Developer', [JAVA]),
    kind: 'work',
    company: 'Digitect',
  },
];

function api(path: string) {
  if (path.includes('projects')) {
    return PROJECTS;
  }
  if (path.includes('about')) {
    return { intro: 'hello', email: 'lars@example.com' };
  }
  if (path.includes('skills')) {
    return [
      { ...CPP, projectCount: 4 },
      { ...PYTHON, projectCount: 1 },
      { ...JAVA, projectCount: 1 },
    ];
  }
  return {
    profile: '',
    experience: [],
    education: [],
    expertise: [],
    contact: { email: 'lars@example.com', location: '', languages: [] },
  };
}

beforeEach(() => {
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
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  window.history.replaceState(null, '', '/');
  window.localStorage.clear();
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

    await waitFor(() =>
      expect(screen.getAllByText('ESRead').length).toBeGreaterThan(1),
    );
    expect(window.location.hash).toBe('');
  });
});

describe('the skill filter', () => {
  const rows = () =>
    screen.queryAllByRole('button', { name: /^(ESRead|ESCam|Flux|WorldMap)/ });

  it('narrows the projects to those carrying every picked skill', async () => {
    render(<Desktop />);
    await waitFor(() => expect(rows()).toHaveLength(4));

    fireEvent.click(await screen.findByRole('button', { name: /^Python/ }));
    await waitFor(() => expect(rows()).toHaveLength(1));
    fireEvent.click(screen.getByRole('button', { name: /^C\+\+/ }));
    expect(rows()).toHaveLength(1);
    expect(
      screen
        .getByRole('button', { name: /^Python/ })
        .getAttribute('aria-pressed'),
    ).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'clear' }));
    expect(rows()).toHaveLength(4);
  });

  it('lists the job behind a skill only used at work', async () => {
    render(<Desktop />);
    await waitFor(() => expect(rows()).toHaveLength(4));
    expect(
      screen.queryByRole('button', { name: /^Backend Developer/ }),
    ).toBeNull();

    fireEvent.click(await screen.findByRole('button', { name: /^Java/ }));
    await waitFor(() => expect(rows()).toHaveLength(0));
    expect(
      screen.getByRole('button', { name: /^Backend Developer/ }),
    ).toBeDefined();
    expect(screen.queryByText('no project uses all of these')).toBeNull();
  });

  it('filters from the tags on an open project too', async () => {
    render(<Desktop />);
    fireEvent.click(
      (await screen.findAllByRole('button', { name: /^Flux/ }))[0],
    );

    const tag = await screen.findByRole('button', {
      name: 'Python',
      pressed: false,
    });
    fireEvent.click(tag);
    await waitFor(() => expect(rows()).toHaveLength(1));
    expect(tag.getAttribute('aria-pressed')).toBe('true');
  });
});

describe('the terminal', () => {
  it('is closed until the bar button opens it, and closes again', async () => {
    render(<Desktop />);
    await screen.findByLabelText('about');
    expect(screen.queryByLabelText('terminal')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'open the terminal' }));
    await waitFor(() =>
      expect(screen.getByLabelText('terminal')).toBeDefined(),
    );

    fireEvent.click(screen.getByRole('button', { name: 'close the terminal' }));
    await waitFor(() => expect(screen.queryByLabelText('terminal')).toBeNull());
  });

  it('closes from its own title bar too', async () => {
    render(<Desktop />);
    await screen.findByLabelText('about');
    fireEvent.click(screen.getByRole('button', { name: 'open the terminal' }));
    await waitFor(() =>
      expect(screen.getByLabelText('terminal')).toBeDefined(),
    );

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
