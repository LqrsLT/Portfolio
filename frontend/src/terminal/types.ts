import type { About, Cv, Host, Project, Skill } from '../api/types';
import type { WorkspaceId } from '../wm/types';

// Structured rather than plain strings, because every command name the terminal
// prints has to be clickable.
export type Segment =
  | { kind: 'text'; text: string }
  | { kind: 'command'; text: string; run: string }
  | { kind: 'link'; text: string; href: string };

export interface Line {
  segments: Segment[];
}

export interface CommandResult {
  lines: Line[];
  clear?: boolean;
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
  setWorkspace: (ws: WorkspaceId) => void;
  // false when the room is not reachable, so the caller can say so honestly
  sendMessage: (text: string) => boolean;
  // null when not connected, otherwise everyone in the room including you
  presence: () => number | null;
  openAdmin: () => void;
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
