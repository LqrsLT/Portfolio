import type { About, Cv, Host, Project, Skill } from '../api/types';

// Structured rather than plain strings, because every command name the terminal
// prints has to be clickable.
export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'command'; text: string; run: string }
  | { kind: 'link'; text: string; href: string };

export interface Line {
  segments: Segment[];
}

// The plain shell, or the one dressed up as Claude Code. Same commands in both.
export type TerminalMode = 'shell' | 'claude';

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

export interface CommandActions {
  openProject: (slug: string) => void;
  openAdmin: () => void;
  closeTerminal: () => void;
  barrelRoll: () => void;
}

export interface CommandContext {
  api: CommandApi;
  actions: CommandActions;
  args: string[];
  // the input after the command word, case and spacing untouched
  rest: string;
  // what the visitor ran before this, oldest first
  history?: readonly string[];
  signal?: AbortSignal;
}

export interface Command {
  name: string;
  summary: string;
  // how to call it, for man, when it takes anything
  usage?: string;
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
