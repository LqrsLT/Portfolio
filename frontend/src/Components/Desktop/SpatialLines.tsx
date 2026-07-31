import { useEffect, useRef } from 'react';
import { ACCENT } from '../../windows/mapRender';
import type { Peer } from '../../wm/world/presence';

interface SpatialLinesProps {
  peers: Peer[];
  enabled: boolean;
}

// Draws a line from this window's centre to each peer's, in this window's own
// coordinates. Only meaningful when the browser reports real screen positions.
export default function SpatialLines({ peers, enabled }: SpatialLinesProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !enabled) {
      return;
    }

    let frame = 0;

    const render = () => {
      if (document.hidden) {
        frame = requestAnimationFrame(render);
        return;
      }

      const ratio = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        return;
      }
      ctx.scale(ratio, ratio);
      ctx.clearRect(0, 0, w, h);

      const originX = window.screenX;
      const originY =
        window.screenY + (window.outerHeight - window.innerHeight);
      const fromX = w / 2;
      const fromY = h / 2;

      ctx.strokeStyle = ACCENT;
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 6]);

      for (const peer of peers) {
        const toX = peer.rect.x + peer.rect.w / 2 - originX;
        const toY = peer.rect.y + peer.rect.h / 2 - originY;
        ctx.globalAlpha = 0.35;
        ctx.beginPath();
        ctx.moveTo(fromX, fromY);
        ctx.lineTo(toX, toY);
        ctx.stroke();
      }

      ctx.globalAlpha = 1;
      frame = requestAnimationFrame(render);
    };

    frame = requestAnimationFrame(render);
    return () => cancelAnimationFrame(frame);
  }, [peers, enabled]);

  if (!enabled) {
    return null;
  }

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-10 h-full w-full"
    />
  );
}
