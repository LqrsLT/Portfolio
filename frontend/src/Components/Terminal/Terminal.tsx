import { Asterisk } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  fetchAbout,
  fetchCv,
  fetchHost,
  fetchProjects,
  fetchSkills,
} from '../../api/client';
import { isAbort } from '../../terminal/abort';
import {
  leaveClaude,
  runClaude,
  SLASH_COMMANDS,
  SPINNER_VERBS,
} from '../../terminal/claude';
import { argumentsFor, complete } from '../../terminal/complete';
import { ORDER, WELCOME } from '../../terminal/registry';
import { runInput } from '../../terminal/run';
import { runVim, VIM_CTRL_C } from '../../terminal/vim';
import {
  cmd,
  line,
  text,
  type CommandActions,
  type CommandResult,
  type Line,
  type Segment,
  type TerminalMode,
} from '../../terminal/types';
import ClaudeWelcome from './ClaudeWelcome';

const API = { fetchAbout, fetchSkills, fetchProjects, fetchCv, fetchHost };

// claude mode pretends to think for this long before it answers
const THINK_MS = 600;

// a tool call longer than this folds, the way Claude Code folds one
const FOLD_AFTER = 10;
const FOLDED_LINES = 8;

const RECENT_COUNT = 3;

// how long a first ctrl+c in claude mode waits for the second
const EXIT_ARM_MS = 2000;

interface Block {
  // the command the visitor ran, echoed above its output
  input?: string;
  lines: Line[];
  // the mode it was printed in, so old output keeps its look after a switch
  mode: TerminalMode;
  // claude mode: the command shown as a tool call
  call?: string;
  // claude mode: the welcome box, with what was run before it opened
  banner?: readonly string[];
  interrupted?: boolean;
  expanded?: boolean;
}

interface TerminalProps {
  actions: CommandActions;
  // set while the wm considers the terminal the focused window
  focusInput?: boolean;
}

function pause(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener(
      'abort',
      () => {
        window.clearTimeout(timer);
        reject(new DOMException('interrupted', 'AbortError'));
      },
      { once: true },
    );
  });
}

function SegmentView({
  segment,
  onRun,
}: {
  segment: Segment;
  onRun: (input: string) => void;
}) {
  if (segment.kind === 'text') {
    return <span>{segment.text}</span>;
  }

  // accent is the colour of everything clickable here, so focus needs a ring of
  // its own rather than a colour change
  const clickable =
    'text-accent underline decoration-dotted underline-offset-4 hover:decoration-solid focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent';

  if (segment.kind === 'link') {
    return (
      <a href={segment.href} className={clickable}>
        {segment.text}
      </a>
    );
  }

  return (
    <button
      type="button"
      onClick={() => onRun(segment.run)}
      className={clickable}
    >
      {segment.text}
    </button>
  );
}

function Lines({
  lines,
  onRun,
}: {
  lines: Line[];
  onRun: (input: string) => void;
}) {
  return (
    <>
      {lines.map((l, li) => (
        <p
          key={li}
          className={`min-h-4 whitespace-pre-wrap ${
            l.muted ? 'text-stroke/60' : 'text-stroke/80'
          }`}
          // a hanging indent, so a wrapped line keeps to its column
          style={
            l.indent
              ? { paddingLeft: `${l.indent}ch`, textIndent: `-${l.indent}ch` }
              : undefined
          }
        >
          {l.segments.map((segment, si) => (
            <SegmentView key={si} segment={segment} onRun={onRun} />
          ))}
        </p>
      ))}
    </>
  );
}

// Claude Code's dot in front of every reply. Drawn, since the terminal stays ascii.
function Bullet({ className }: { className: string }) {
  return (
    <span
      aria-hidden="true"
      className={`mt-1 inline-block size-2 shrink-0 rounded-full ${className}`}
    />
  );
}

// the elbow that hangs a tool's output under its call
function Elbow() {
  return (
    <span
      aria-hidden="true"
      className="ml-0.5 inline-block h-2 w-2 shrink-0 border-b border-l border-stroke/50"
    />
  );
}

export default function Terminal({ actions, focusInput }: TerminalProps) {
  const [blocks, setBlocks] = useState<Block[]>([
    { lines: WELCOME, mode: 'shell' },
  ]);
  const [input, setInput] = useState('');
  const [past, setPast] = useState<string[]>([]);
  const [pastIndex, setPastIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState<TerminalMode>('shell');
  const [verb, setVerb] = useState(SPINNER_VERBS[0]);
  // the mode vim drops you back in, since it can be opened from claude too
  const [vimReturn, setVimReturn] = useState<TerminalMode>('shell');
  const [exitArmed, setExitArmed] = useState(false);
  const armTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);
  const runningRef = useRef('');
  const slugsRef = useRef<string[] | null>(null);
  const lifetimeRef = useRef(new AbortController());

  useEffect(() => {
    if (focusInput) {
      inputRef.current?.focus();
    }
  }, [focusInput]);

  // a command that runs while the terminal is going away must not land anywhere
  useEffect(() => {
    const lifetime = lifetimeRef.current;
    return () => {
      controllerRef.current?.abort();
      lifetime.abort();
      if (armTimer.current !== null) {
        window.clearTimeout(armTimer.current);
      }
    };
  }, []);

  useEffect(() => {
    const box = scrollRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [blocks, busy]);

  const print = (block: Block) => setBlocks((b) => [...b, block]);

  const settle = (raw: string, result: CommandResult & { call?: string }) => {
    if (result.clear) {
      setBlocks([]);
      return;
    }
    const next = result.mode ?? mode;
    if (next === 'claude' && mode !== 'claude') {
      // the command that opened it is echoed the plain way, then the box
      setBlocks((b) => [
        ...b,
        { input: raw, lines: [], mode },
        {
          lines: [],
          mode: 'claude',
          banner: past.slice(-RECENT_COUNT).reverse(),
        },
      ]);
    } else {
      print({ input: raw, lines: result.lines, mode, call: result.call });
    }
    if (next === 'vim' && mode !== 'vim') {
      setVimReturn(mode);
    }
    if (next !== mode) {
      setMode(next);
    }
  };

  const run = async (raw: string) => {
    if (busy) {
      return;
    }
    setInput('');
    setPastIndex(null);
    // nothing in vim reaches the commands, and nothing in it takes time
    if (mode === 'vim') {
      const result = runVim(raw);
      print({ input: raw, lines: result.lines, mode });
      if (result.mode) {
        setMode(vimReturn);
      }
      return;
    }
    // claude code ignores an empty prompt, the shell echoes it
    if (mode === 'claude' && !raw.trim()) {
      return;
    }
    if (raw.trim()) {
      setPast((p) => [...p, raw]);
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    runningRef.current = raw;
    setBusy(true);

    try {
      const deps = { api: API, actions, signal: controller.signal };
      let result;
      if (mode === 'claude') {
        // slash commands answer at once, the rest gets a moment of fake thought
        if (raw.trim() && !/^\s*[/?]/.test(raw)) {
          setVerb(
            SPINNER_VERBS[Math.floor(Math.random() * SPINNER_VERBS.length)],
          );
          await pause(THINK_MS, controller.signal);
        }
        result = await runClaude(raw, deps);
      } else {
        result = await runInput(raw, deps);
      }
      if (controller.signal.aborted) {
        return;
      }
      settle(raw, result ?? { lines: [] });
    } catch (cause) {
      // the only throw left is an abort, from esc or from unmounting, and both
      // already have whatever ui they need
      if (!isAbort(cause)) {
        throw cause;
      }
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
      }
    }
  };

  const interrupt = () => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setBusy(false);
    print({
      input: runningRef.current,
      lines: [],
      mode,
      interrupted: true,
    });
  };

  const loadSlugs = async (): Promise<string[]> => {
    if (slugsRef.current) {
      return slugsRef.current;
    }
    try {
      const projects = await fetchProjects(lifetimeRef.current.signal);
      slugsRef.current = projects.map((p) => p.slug);
    } catch (cause) {
      if (isAbort(cause)) {
        throw cause;
      }
      // completion is a convenience, a list that will not load completes nothing
      return [];
    }
    return slugsRef.current;
  };

  const onTab = async () => {
    const names = mode === 'claude' ? [...ORDER, ...SLASH_COMMANDS] : ORDER;
    const command = input.split(' ')[0].toLowerCase();
    const slugs =
      command === 'open' && input.includes(' ') ? await loadSlugs() : [];
    const done = complete(input, names, (name) => argumentsFor(name, slugs));
    setInput(done.value);
    if (done.options.length > 0) {
      const head = input.split(' ').slice(0, -1).concat('').join(' ');
      print({
        input,
        mode,
        lines: [
          line(
            ...done.options.flatMap((option) => [
              cmd(`${head}${option}`.trim(), option),
              text('  '),
            ]),
          ),
        ],
      });
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      void run(input);
      return;
    }

    // an empty line lets tab move focus on, so the keyboard is never trapped here
    if (e.key === 'Tab' && input.trim() && !e.shiftKey && mode !== 'vim') {
      e.preventDefault();
      onTab().catch((cause: unknown) => {
        if (!isAbort(cause)) {
          throw cause;
        }
      });
      return;
    }

    if (e.key === 'l' && e.ctrlKey) {
      e.preventDefault();
      setBlocks([]);
      return;
    }

    // ctrl+c copies when something is selected, and interrupts when nothing is
    const selecting =
      e.currentTarget.selectionStart !== e.currentTarget.selectionEnd ||
      Boolean(window.getSelection()?.toString());
    if (e.key === 'c' && e.ctrlKey && !selecting) {
      e.preventDefault();
      if (busy) {
        interrupt();
        return;
      }
      // the joke is that it does not work here
      if (mode === 'vim') {
        print({ lines: [VIM_CTRL_C], mode });
        return;
      }
      // claude code: a typed line is cleared, an empty one asks for a second press
      if (mode === 'claude') {
        if (input) {
          setInput('');
          return;
        }
        if (armTimer.current !== null) {
          window.clearTimeout(armTimer.current);
          armTimer.current = null;
        }
        if (exitArmed) {
          setExitArmed(false);
          print({ lines: leaveClaude().lines, mode });
          setMode('shell');
          return;
        }
        setExitArmed(true);
        armTimer.current = window.setTimeout(() => {
          armTimer.current = null;
          setExitArmed(false);
        }, EXIT_ARM_MS);
        return;
      }
      print({ input, lines: [], mode, interrupted: true });
      setInput('');
      return;
    }

    if (e.key === 'Escape' && busy) {
      // the desk closes a project on escape, this one is the terminal's
      e.stopPropagation();
      interrupt();
      return;
    }

    if (e.key === 'ArrowUp' && past.length > 0) {
      e.preventDefault();
      const next =
        pastIndex === null ? past.length - 1 : Math.max(0, pastIndex - 1);
      setPastIndex(next);
      setInput(past[next]);
      return;
    }

    if (e.key === 'ArrowDown' && pastIndex !== null) {
      e.preventDefault();
      const next = pastIndex + 1;
      if (next >= past.length) {
        setPastIndex(null);
        setInput('');
        return;
      }
      setPastIndex(next);
      setInput(past[next]);
    }
  };

  const onRun = (next: string) => void run(next);

  const expand = (index: number) =>
    setBlocks((b) =>
      b.map((block, i) => (i === index ? { ...block, expanded: true } : block)),
    );

  const shellBlock = (block: Block) => (
    <>
      {block.input !== undefined && (
        <p className="whitespace-pre-wrap text-stroke/70">
          {block.mode === 'vim' ? (
            <span className="text-stroke/80">:</span>
          ) : (
            <span className="text-accent">$ </span>
          )}
          {block.mode === 'vim' ? block.input.replace(/^:/, '') : block.input}
          {block.interrupted && '^C'}
        </p>
      )}
      <Lines lines={block.lines} onRun={onRun} />
    </>
  );

  const claudeBlock = (block: Block, index: number) => {
    if (block.banner) {
      return (
        <ClaudeWelcome
          help={<SegmentView segment={cmd('/help')} onRun={onRun} />}
          recent={block.banner.map((entry) => (
            <SegmentView key={entry} segment={cmd(entry)} onRun={onRun} />
          ))}
        />
      );
    }

    const folded = !block.expanded && block.lines.length > FOLD_AFTER;
    const shown = folded ? block.lines.slice(0, FOLDED_LINES) : block.lines;

    return (
      <>
        {block.input !== undefined && (
          <p className="whitespace-pre-wrap bg-stroke/10 px-1 text-stroke/80">
            <span className="text-stroke/60">&gt; </span>
            {block.input}
          </p>
        )}
        {block.interrupted && (
          <p className="flex gap-2 pl-4">
            <Elbow />
            <span className="text-red-400">Interrupted by user</span>
          </p>
        )}
        {block.call !== undefined && (
          <div className="flex gap-2">
            <Bullet className="bg-green-400" />
            <div className="flex min-w-0 flex-1 flex-col">
              <p className="whitespace-pre-wrap">
                <span className="font-bold">Terminal</span>
                <span className="text-stroke/70">({block.call})</span>
              </p>
              {block.lines.length > 0 && (
                <div className="flex gap-2">
                  <Elbow />
                  <div className="flex min-w-0 flex-1 flex-col">
                    <Lines lines={shown} onRun={onRun} />
                    {folded && (
                      <button
                        type="button"
                        onClick={() => expand(index)}
                        className="w-fit text-stroke/60 hover:text-stroke focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-accent"
                      >
                        ... +{block.lines.length - FOLDED_LINES} lines (click to
                        expand)
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
        {block.call === undefined && block.lines.length > 0 && (
          <div className="flex gap-2">
            <Bullet className="bg-stroke" />
            <div className="flex min-w-0 flex-1 flex-col">
              <Lines lines={block.lines} onRun={onRun} />
            </div>
          </div>
        )}
      </>
    );
  };

  return (
    <div
      className="flex h-full flex-col gap-2 font-mono text-xs leading-4"
      onClick={() => inputRef.current?.focus()}
    >
      <div
        ref={scrollRef}
        aria-live="polite"
        className="wm-scrollbar flex min-h-0 flex-1 flex-col gap-2 overflow-auto"
      >
        {blocks.map((block, bi) => (
          <div
            key={bi}
            className={`flex flex-col ${block.mode === 'claude' ? 'gap-1' : ''}`}
          >
            {block.mode === 'claude'
              ? claudeBlock(block, bi)
              : shellBlock(block)}
          </div>
        ))}
        {busy && mode === 'claude' && (
          <p className="flex items-center gap-2 text-claude">
            <Asterisk
              size={12}
              strokeWidth={2}
              aria-hidden="true"
              className="animate-[spin_2s_linear_infinite] motion-reduce:animate-none"
            />
            {verb}...
            <span className="text-stroke/60">(esc to interrupt)</span>
          </p>
        )}
      </div>

      {mode === 'claude' ? (
        <div className="flex flex-col gap-1">
          <div className="flex items-center gap-2 border-y border-stroke/30 py-1">
            <span aria-hidden="true" className="text-stroke/70">
              &gt;
            </span>
            <input
              ref={inputRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="terminal input"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 bg-transparent caret-claude outline-none placeholder:text-stroke/60"
              placeholder='Try "find esp32"'
            />
          </div>
          <p className="text-stroke/60">
            {exitArmed ? (
              'Press Ctrl-C again to exit'
            ) : (
              <>
                <SegmentView segment={cmd('?', '?')} onRun={onRun} /> for
                shortcuts
              </>
            )}
          </p>
        </div>
      ) : (
        <div className="flex items-center gap-2 border-t border-stroke/20 pt-2">
          <span
            aria-hidden="true"
            className={mode === 'vim' ? 'text-stroke/80' : 'text-accent'}
          >
            {mode === 'vim' ? ':' : '$'}
          </span>
          <input
            ref={inputRef}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={onKeyDown}
            aria-label="terminal input"
            autoComplete="off"
            spellCheck={false}
            className="min-w-0 flex-1 bg-transparent caret-accent outline-none placeholder:text-stroke/70"
            placeholder={mode === 'vim' ? '' : 'help'}
          />
        </div>
      )}
    </div>
  );
}
