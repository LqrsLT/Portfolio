import { useEffect, useMemo, useRef } from 'react';
import { WindowError, WindowSkeleton } from '../Components/Window/WindowState';
import { fetchProjects } from '../api/client';
import { useApi } from '../state/useApi';
import { useContainerSize } from '../state/useContainerSize';
import { buildGraph, layout } from '../wm/graph';
import type { Point } from '../wm/types';
import type { Selection } from '../wm/world/sync';
import { draw, hitTest } from './mapRender';

interface MapProps {
  selection: Selection | null;
  onSelect: (selection: Selection | null) => void;
}

function toId(selection: Selection | null): string | null {
  if (!selection) {
    return null;
  }
  return selection.kind === 'project'
    ? `project:${selection.id}`
    : `tech:${selection.id}`;
}

export default function MapWindow({ selection, onSelect }: MapProps) {
  const { data, error, loading, retry } = useApi(fetchProjects);
  const { ref, size } = useContainerSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const graph = useMemo(() => buildGraph(data ?? []), [data]);
  const positions = useMemo(
    () => (size ? layout(graph, size) : new Map<string, Point>()),
    [graph, size],
  );
  const selectedId = toId(selection);

  // The layout is settled before it is ever drawn, so there is no animation to
  // run: one frame per change, and none at all while the tab is hidden.
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !size) {
      return;
    }

    let frame = 0;
    const paint = () => {
      if (document.hidden) {
        return;
      }
      frame = requestAnimationFrame(() => {
        const ratio = window.devicePixelRatio || 1;
        canvas.width = size.w * ratio;
        canvas.height = size.h * ratio;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          return;
        }
        ctx.scale(ratio, ratio);
        draw(ctx, { graph, positions, size, selectedId });
      });
    };

    // a tab that loads in the background has to catch up when it is looked at
    paint();
    document.addEventListener('visibilitychange', paint);

    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', paint);
    };
  }, [graph, positions, size, selectedId]);

  if (loading) {
    return <WindowSkeleton lines={5} />;
  }
  if (error) {
    return <WindowError message={error} onRetry={retry} />;
  }

  const select = (kind: Selection['kind'], id: string) => {
    const same = selection?.kind === kind && selection.id === id;
    onSelect(same ? null : { kind, id });
  };

  const onCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const hit = hitTest(
      { graph, positions },
      { x: e.clientX - box.left, y: e.clientY - box.top },
    );
    if (!hit) {
      onSelect(null);
      return;
    }
    select(hit.kind === 'tech' ? 'tech' : 'project', hit.ref);
  };

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <p className="shrink-0 font-mono text-xs text-stroke/60">
        every line is a project that used that technology. pick one to see what
        it connects to.
      </p>

      <ul className="flex shrink-0 flex-wrap gap-x-5 gap-y-1 font-mono text-xs text-stroke/60">
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full bg-stroke"
          />
          project
        </li>
        <li className="flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2 w-2 shrink-0 rounded-full border border-stroke"
          />
          technology
        </li>
        <li className="flex items-center gap-2">
          <span aria-hidden="true" className="h-px w-4 shrink-0 bg-stroke/50" />
          used in
        </li>
      </ul>

      <div className="flex min-h-0 flex-1 flex-col gap-4 md:flex-row">
        <div ref={ref} className="relative min-h-64 flex-1">
          <canvas
            ref={canvasRef}
            onClick={onCanvasClick}
            aria-hidden="true"
            className="absolute inset-0 h-full w-full"
            style={{ width: size?.w, height: size?.h }}
          />
        </div>

        {/* the canvas is decoration: this list is the real control and what a
          screen reader walks */}
        <ul className="wm-scrollbar flex max-h-full shrink-0 flex-col gap-1 overflow-auto md:w-48">
          {graph.nodes.map((node) => {
            const active = node.id === selectedId;
            return (
              <li key={node.id}>
                <button
                  type="button"
                  aria-pressed={active}
                  onClick={() =>
                    select(node.kind === 'tech' ? 'tech' : 'project', node.ref)
                  }
                  className={`w-full border px-2 py-1 text-left font-mono text-xs transition-colors motion-reduce:transition-none ${
                    active
                      ? 'border-accent text-accent'
                      : 'border-stroke/20 hover:border-accent focus-visible:border-accent'
                  }`}
                >
                  {node.label}
                  <span className="ml-2 text-stroke/70">
                    {node.kind}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
