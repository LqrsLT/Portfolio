import { useEffect, useRef, useState } from 'react';
import {
  fetchAbout,
  fetchCv,
  fetchHost,
  fetchProjects,
  fetchSkills,
} from '../../api/client';
import { useChat, type ChatLine } from '../../chat/context';
import { WELCOME } from '../../terminal/registry';
import { runInput } from '../../terminal/run';
import {
  line,
  text,
  type CommandActions,
  type Line,
  type Segment,
} from '../../terminal/types';

const API = { fetchAbout, fetchSkills, fetchProjects, fetchCv, fetchHost };

// the longest colour and animal pair, so the messages line up in a column
const HANDLE_WIDTH = 12;

function chatLine(entry: ChatLine): Line {
  return line(text(`${entry.handle.padEnd(HANDLE_WIDTH)}  ${entry.text}`));
}

interface Block {
  // the command the visitor ran, echoed above its output
  input?: string;
  lines: Line[];
}

interface TerminalProps {
  actions: CommandActions;
  // set while the wm considers the terminal the focused window
  focusInput?: boolean;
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

export default function Terminal({ actions, focusInput }: TerminalProps) {
  const [blocks, setBlocks] = useState<Block[]>([{ lines: WELCOME }]);
  const [input, setInput] = useState('');
  const [past, setPast] = useState<string[]>([]);
  const [pastIndex, setPastIndex] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const controllerRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (focusInput) {
      inputRef.current?.focus();
    }
  }, [focusInput]);

  // a command that runs while the terminal is going away must not land anywhere
  useEffect(() => () => controllerRef.current?.abort(), []);

  // Anything said while this terminal was closed is still unread, so the first
  // render after opening catches up before live messages start arriving.
  const chat = useChat();
  const seenRef = useRef<number | null>(null);
  if (seenRef.current === null) {
    seenRef.current = chat.readThrough;
  }

  useEffect(() => {
    const fresh = chat.log.filter((entry) => entry.seq > (seenRef.current ?? 0));
    if (fresh.length === 0) {
      return;
    }
    seenRef.current = fresh[fresh.length - 1].seq;
    setBlocks((b) => [...b, { lines: fresh.map(chatLine) }]);
    chat.markRead();
  }, [chat]);

  useEffect(() => {
    const box = scrollRef.current;
    if (box) {
      box.scrollTop = box.scrollHeight;
    }
  }, [blocks]);

  const run = async (raw: string) => {
    if (busy) {
      return;
    }
    setInput('');
    setPastIndex(null);
    if (raw.trim()) {
      setPast((p) => [...p, raw]);
    }

    const controller = new AbortController();
    controllerRef.current = controller;
    setBusy(true);

    try {
      const result = await runInput(raw, {
        api: API,
        actions,
        signal: controller.signal,
      });
      if (result?.clear) {
        setBlocks([]);
        return;
      }
      setBlocks((b) => [...b, { input: raw, lines: result?.lines ?? [] }]);
    } catch {
      // the only throw left is the abort from unmounting, and that has no ui
    } finally {
      if (!controller.signal.aborted) {
        setBusy(false);
      }
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      void run(input);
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
          <div key={bi} className="flex flex-col">
            {block.input !== undefined && (
              <p className="text-stroke/70">
                <span className="text-accent">$ </span>
                {block.input}
              </p>
            )}
            {block.lines.map((l, li) => (
              <p
                key={li}
                className="min-h-4 whitespace-pre-wrap text-stroke/80"
              >
                {l.segments.map((segment, si) => (
                  <SegmentView
                    key={si}
                    segment={segment}
                    onRun={(next) => void run(next)}
                  />
                ))}
              </p>
            ))}
          </div>
        ))}
      </div>

      <div className="flex items-center gap-2 border-t border-stroke/20 pt-2">
        <span aria-hidden="true" className="text-accent">
          $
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
          placeholder="help"
        />
      </div>
    </div>
  );
}
