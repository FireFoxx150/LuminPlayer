import { describe, expect, test } from 'bun:test';
import { pannedFocus } from './zoomPan';

// A 1000x500 view with a 1000x500 video at 200%: the picture is 2000x1000, so 1000px overflows each way.
const view = { width: 1000, height: 500 };
const video = { width: 1000, height: 500 };

describe('pannedFocus', () => {
  test('dragging right by the overflow reaches the start edge', () => {
    const focus = pannedFocus({ x: 1, y: 0.5 }, { dx: 500, dy: 0 }, view, video, 1);
    expect(focus.x).toBeCloseTo(0.5, 6);
  });

  test('the picture follows the pointer one-to-one', () => {
    const focus = pannedFocus({ x: 0.5, y: 0.5 }, { dx: 100, dy: 0 }, view, video, 1);
    expect(focus.x).toBeCloseTo(0.4, 6);
  });

  test('focus stops at the edges instead of passing them', () => {
    const focus = pannedFocus({ x: 0.9, y: 0.5 }, { dx: -5000, dy: 0 }, view, video, 1);
    expect(focus.x).toBe(1);
  });

  test('an axis that does not overflow keeps its focus', () => {
    const focus = pannedFocus({ x: 0.5, y: 0.5 }, { dx: 0, dy: 300 }, view, video, 0);
    expect(focus.y).toBe(0.5);
  });

  test('unknown video size leaves focus alone', () => {
    const focus = pannedFocus({ x: 0.5, y: 0.5 }, { dx: 100, dy: 0 }, view, { width: 0, height: 0 }, 1);
    expect(focus).toEqual({ x: 0.5, y: 0.5 });
  });
});
