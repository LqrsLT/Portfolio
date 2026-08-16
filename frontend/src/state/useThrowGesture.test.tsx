// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useThrowGesture, type ThrowRequest } from './useThrowGesture';

afterEach(cleanup);
afterEach(() => {
  vi.useRealTimers();
});

let clock = 0;
const tick = (ms: number) => {
  clock += ms;
};

beforeEach(() => {
  clock = 0;
  // jsdom has no pointer capture, and the gesture is not what is under test here
  Element.prototype.setPointerCapture = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn(() => false);
  Element.prototype.releasePointerCapture = vi.fn();
});

function Probe({
  send,
  enabled = true,
  onOpen,
}: {
  send: (r: ThrowRequest) => boolean;
  enabled?: boolean;
  onOpen?: () => void;
}) {
  const gesture = useThrowGesture(send, enabled, () => clock);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (!gesture.justDragged()) {
            onOpen?.();
          }
        }}
        {...gesture.handlersFor('esread', 'ESRead')}
      >
        ESRead
      </button>
      <p data-testid="flying">
        {gesture.flying ? gesture.flying.title : 'none'}
      </p>
    </>
  );
}

// A drag from (x0,y0) to (x1,y1) taking ms, released at the end.
function flick(
  row: HTMLElement,
  from: [number, number],
  to: [number, number],
  ms: number,
) {
  fireEvent.pointerDown(row, {
    clientX: from[0],
    clientY: from[1],
    button: 0,
    pointerId: 1,
  });
  tick(ms);
  fireEvent.pointerMove(row, { clientX: to[0], clientY: to[1], pointerId: 1 });
  fireEvent.pointerUp(row, { clientX: to[0], clientY: to[1], pointerId: 1 });
}

describe('useThrowGesture', () => {
  it('sends a project when the row is flicked', () => {
    const sent: ThrowRequest[] = [];
    const send = vi.fn((r: ThrowRequest) => {
      sent.push(r);
      return true;
    });
    render(<Probe send={send} />);

    flick(screen.getByRole('button'), [10, 100], [210, 100], 40);

    expect(send).toHaveBeenCalledTimes(1);
    const request = sent[0];
    expect(request.slug).toBe('esread');
    expect(request.velocity.x).toBeCloseTo(5);
    expect(request.at).toEqual({ x: 210, y: 100 });
  });

  it('leaves a plain click alone', () => {
    const send = vi.fn(() => true);
    const onOpen = vi.fn();
    render(<Probe send={send} onOpen={onOpen} />);

    const row = screen.getByRole('button');
    fireEvent.pointerDown(row, {
      clientX: 10,
      clientY: 10,
      button: 0,
      pointerId: 1,
    });
    fireEvent.pointerUp(row, { clientX: 10, clientY: 10, pointerId: 1 });
    fireEvent.click(row);

    expect(send).not.toHaveBeenCalled();
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it('does not throw on a slow drag', () => {
    const send = vi.fn(() => true);
    render(<Probe send={send} />);

    flick(screen.getByRole('button'), [10, 100], [60, 100], 2000);

    expect(send).not.toHaveBeenCalled();
  });

  it('does not open the project it just threw', () => {
    const onOpen = vi.fn();
    render(<Probe send={() => true} onOpen={onOpen} />);

    const row = screen.getByRole('button');
    flick(row, [10, 100], [210, 100], 40);
    fireEvent.click(row);

    expect(onOpen).not.toHaveBeenCalled();
  });

  it('stays out of the way when there is nowhere to throw to', () => {
    const send = vi.fn(() => true);
    render(<Probe send={send} enabled={false} />);

    flick(screen.getByRole('button'), [10, 100], [210, 100], 40);

    expect(send).not.toHaveBeenCalled();
    expect(screen.getByTestId('flying').textContent).toBe('none');
  });

  it('shows the card while the row is being dragged', () => {
    render(<Probe send={() => true} />);
    const row = screen.getByRole('button');

    fireEvent.pointerDown(row, {
      clientX: 10,
      clientY: 10,
      button: 0,
      pointerId: 1,
    });
    tick(20);
    fireEvent.pointerMove(row, { clientX: 90, clientY: 10, pointerId: 1 });

    expect(screen.getByTestId('flying').textContent).toBe('ESRead');
  });

  it('keeps the card visible when nobody caught it', () => {
    render(<Probe send={() => false} />);

    flick(screen.getByRole('button'), [10, 100], [210, 100], 40);

    expect(screen.getByTestId('flying').textContent).toBe('ESRead');
  });

  it('drops the pending timer when the row goes away mid flight', () => {
    vi.useFakeTimers();
    const view = render(<Probe send={() => true} />);

    flick(screen.getByRole('button'), [10, 100], [210, 100], 40);
    expect(vi.getTimerCount()).toBe(1);

    view.unmount();

    // left running, it would clear the card on a component that is already gone
    expect(vi.getTimerCount()).toBe(0);
  });

  it('drops the pending timer of a throw nobody caught', () => {
    vi.useFakeTimers();
    const view = render(<Probe send={() => false} />);

    flick(screen.getByRole('button'), [10, 100], [210, 100], 40);
    expect(vi.getTimerCount()).toBe(1);

    view.unmount();

    expect(vi.getTimerCount()).toBe(0);
  });
});
