// Pan position for a zoomed picture. Focus runs 0 to 1 on each axis: 0 shows the start edge, 1 the far edge.

type Size = { width: number; height: number };

/**
 * The focus after dragging the picture by `drag` pixels. The picture follows the pointer and stops at its edges.
 * The picture is fitted to the view, then zoomed by 2^zoom, as mpv does.
 */
export function pannedFocus(
  focus: { x: number; y: number },
  drag: { dx: number; dy: number },
  view: Size,
  video: Size,
  zoom: number,
): { x: number; y: number } {
  if (video.width <= 0 || video.height <= 0) return focus;
  const scale = Math.min(view.width / video.width, view.height / video.height) * Math.pow(2, zoom);
  const step = (move: number, viewSize: number, videoSize: number, at: number) => {
    const overflow = videoSize * scale - viewSize;
    if (overflow <= 0) return at;
    return Math.min(1, Math.max(0, at - move / overflow));
  };
  return {
    x: step(drag.dx, view.width, video.width, focus.x),
    y: step(drag.dy, view.height, video.height, focus.y),
  };
}
