import type { About, Cv, Host, Project, Skill } from '../api/types';

// Structured rather than plain strings, because every command name the terminal
// prints has to be clickable.
export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'command'; text: string; run: string }
  | { kind: 'link'; text: string; href: string };

export interface Line {
  segments: Segment[];
  // a wrapped line starts this many characters in, so it stays in its column
  indent?: number;
  // a section heading, quieter than what it heads
  muted?: boolean;
}

// The plain shell, the one dressed up as Claude Code, or vim, which only lets go
// on a quit.
export type TerminalMode = 'shell' | 'claude' | 'vim';

export interface CommandResult {
  lines: Line[];
  clear?: boolean;
  // the shell switches to this once the lines are printed
  mode?: TerminalMode;
}

// The core never imports the api client or the reducer, so tests hand it stubs.
export interface CommandApi {
  fetchAbout: (signal?: AbortSignal) => Promise<About>;
  fetchSkills: (signal?: AbortSignal) => Promise<Skill[]>;
  fetchProjects: (signal?: AbortSignal) => Promise<Project[]>;
  fetchCv: (signal?: AbortSignal) => Promise<Cv>;
  fetchHost: (signal?: AbortSignal) => Promise<Host>;
}

// what the whole desktop can be asked to do, for fun
export type Stunt = 'barrel-roll' | 'flip';

export interface CommandActions {
  openProject: (slug: string) => void;
  openAdmin: () => void;
  stunt: (move: Stunt) => void;
}

export interface CommandContext {
  api: CommandApi;
  actions: CommandActions;
  args: string[];
  // the input after the command word, case and spacing untouched
  rest: string;
  signal?: AbortSignal;
}

export interface Command {
  name: string;
  summary: string;
  // whether anything may follow the name. One that takes nothing, given more, is
  // not run with the rest thrown away.
  takesArgs?: boolean;
  run: (ctx: CommandContext) => Promise<CommandResult> | CommandResult;
}

export function text(value: string): Segment {
  return { kind: 'text', text: value };
}

export function cmd(run: string, label?: string): Segment {
  return { kind: 'command', text: label ?? run, run };
}

export function link(label: string, href: string): Segment {
  return { kind: 'link', text: label, href };
}

export function line(...segments: Segment[]): Line {
  return { segments };
}

export function blank(): Line {
  return { segments: [] };
}
