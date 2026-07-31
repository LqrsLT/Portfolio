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
  return { openProject: vi.fn(), setWorkspace: vi.fn() };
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
    type('sudo');
    await waitFor(() =>
      expect(screen.getByText(/I do not know "sudo"/)).toBeDefined(),
    );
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

  it('closes on escape', () => {
    const onClose = vi.fn();
    render(<Terminal actions={actions()} onClose={onClose} />);
    fireEvent.keyDown(screen.getByLabelText('terminal input'), {
      key: 'Escape',
    });
    expect(onClose).toHaveBeenCalled();
  });
});
