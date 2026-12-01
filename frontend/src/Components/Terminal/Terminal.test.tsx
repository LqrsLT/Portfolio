// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import Terminal from './Terminal';

afterEach(cleanup);

const ABOUT = { intro: 'Hi, I am Lars.', email: 'lars@example.com' };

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
    languages: [],
    links: [],
  },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (path: string) => {
      const body = path.endsWith('/projects') ? PROJECTS : ABOUT;
      return new Response(JSON.stringify(body), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      });
    }),
  );
});

afterEach(() => vi.unstubAllGlobals());

function actions() {
  return {
    openProject: vi.fn(),
    openAdmin: vi.fn(),
    barrelRoll: vi.fn(),
  };
}

function type(value: string) {
  const input = screen.getByLabelText('terminal input');
  fireEvent.change(input, { target: { value } });
  fireEvent.keyDown(input, { key: 'Enter' });
  return input;
}

describe('Terminal', () => {
  it('greets with a clickable help command', () => {
    render(<Terminal actions={actions()} />);
    expect(screen.getByRole('button', { name: 'help' })).toBeDefined();
  });

  it('echoes the command and prints its output', async () => {
    render(<Terminal actions={actions()} />);
    type('about');
    await waitFor(() =>
      expect(screen.getByText('Hi, I am Lars.')).toBeDefined(),
    );
    expect(screen.getByText('about')).toBeDefined();
  });

  it('runs a command when its name is clicked', async () => {
    render(<Terminal actions={actions()} />);
    fireEvent.click(screen.getByRole('button', { name: 'help' }));
    await waitFor(() =>
      expect(screen.getByRole('button', { name: 'contact' })).toBeDefined(),
    );
  });

  it('opens a project through the actions when clicked', async () => {
    const a = actions();
    render(<Terminal actions={a} />);
    type('projects');
    const project = await screen.findByRole('button', { name: 'ESRead' });
    fireEvent.click(project);
    await waitFor(() => expect(a.openProject).toHaveBeenCalledWith('esread'));
  });

  it('nudges toward help on unknown input', async () => {
    render(<Terminal actions={actions()} />);
    type('frobnicate');
    await waitFor(() =>
      expect(screen.getByText(/I do not know "frobnicate"/)).toBeDefined(),
    );
  });

  it('completes a command name on tab', () => {
    render(<Terminal actions={actions()} />);
    const input = screen.getByLabelText('terminal input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'neo' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    expect(input.value).toBe('neofetch ');
  });

  it('completes a project slug after open', async () => {
    render(<Terminal actions={actions()} />);
    const input = screen.getByLabelText('terminal input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'open es' } });
    fireEvent.keyDown(input, { key: 'Tab' });
    await waitFor(() => expect(input.value).toBe('open esread '));
  });

  it('lets tab leave an empty input alone', () => {
    render(<Terminal actions={actions()} />);
    const input = screen.getByLabelText('terminal input');
    const tab = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    input.dispatchEvent(tab);
    expect(tab.defaultPrevented).toBe(false);
  });

  it('turns into claude code and back', async () => {
    render(<Terminal actions={actions()} />);
    type('claude');
    await waitFor(() =>
      expect(screen.getByText('Welcome back, guest!')).toBeDefined(),
    );
    expect(screen.getByPlaceholderText('Try "find esp32"')).toBeDefined();

    type('about');
    await waitFor(() =>
      expect(screen.getByText('Hi, I am Lars.')).toBeDefined(),
    );
    expect(screen.getByText('(about)')).toBeDefined();

    type('/exit');
    await waitFor(() =>
      expect(screen.getByPlaceholderText('help')).toBeDefined(),
    );
  });

  it('lists what ran before claude opened, not what came after', async () => {
    render(<Terminal actions={actions()} />);
    type('about');
    await screen.findByText('Hi, I am Lars.');
    type('claude');
    await screen.findByText('Welcome back, guest!');
    type('projects');
    await screen.findByText('(projects)');
    expect(screen.getAllByRole('button', { name: 'about' })).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'projects' })).toBeNull();
  });

  it('leaves claude mode on a second ctrl+c, not the first', async () => {
    render(<Terminal actions={actions()} />);
    type('claude');
    await screen.findByText('Welcome back, guest!');
    const input = screen.getByLabelText('terminal input');

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true });
    expect(screen.getByText('Press Ctrl-C again to exit')).toBeDefined();
    expect(screen.queryByPlaceholderText('help')).toBeNull();

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true });
    expect(screen.getByPlaceholderText('help')).toBeDefined();
  });

  it('keeps hold in vim until a quit, ctrl+c or not', async () => {
    render(<Terminal actions={actions()} />);
    const input = type('vim');
    await screen.findByText(/VIM - Vi IMproved/);

    fireEvent.keyDown(input, { key: 'c', ctrlKey: true });
    expect(
      screen.getByText(/Type\s+:qa\s+and press <Enter> to exit Vim/),
    ).toBeDefined();
    type('exit');
    expect(screen.getByText('E492: Not an editor command: exit')).toBeDefined();
    expect(screen.queryByPlaceholderText('help')).toBeNull();

    type(':q');
    expect(screen.getByText('You escaped vim. Very few do.')).toBeDefined();
    expect(screen.getByPlaceholderText('help')).toBeDefined();
  });

  it('answers free text in claude mode without a model', async () => {
    render(<Terminal actions={actions()} />);
    type('claude');
    await screen.findByText('Welcome back, guest!');
    type('what can the volumetric display do');
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'find volumetric' }),
      ).toBeDefined(),
    );
  });

  it('interrupts claude on escape', async () => {
    render(<Terminal actions={actions()} />);
    type('claude');
    await screen.findByText('Welcome back, guest!');
    const input = type('about');
    fireEvent.keyDown(input, { key: 'Escape' });
    expect(screen.getByText('Interrupted by user')).toBeDefined();
    await new Promise((done) => setTimeout(done, 700));
    expect(screen.queryByText('Hi, I am Lars.')).toBeNull();
  });

  it('walks the input history with the arrow keys', async () => {
    render(<Terminal actions={actions()} />);
    type('about');
    await waitFor(() =>
      expect(screen.getByText('Hi, I am Lars.')).toBeDefined(),
    );

    const input = screen.getByLabelText('terminal input') as HTMLInputElement;
    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(input.value).toBe('about');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.value).toBe('');
  });

  it('empties the scrollback on clear', async () => {
    render(<Terminal actions={actions()} />);
    type('clear');
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'help' })).toBeNull(),
    );
  });
});
