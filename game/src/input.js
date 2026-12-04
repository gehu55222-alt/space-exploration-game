// Starfall Survey — keyboard and mouse input.
// Keys are tracked by their physical code so the layout does not matter.
// The mouse reports its position in world coordinates and the last click.
export function createInput(canvas) {
  const keys = new Set();
  // Keys pressed since the last frame, kept apart from the held set: a
  // quick tap (keydown + keyup inside one frame) must still register.
  const pressedQueue = new Set();
  const mouse = { x: 0, y: 0, worldX: 0, worldY: 0, clicked: false, clickX: 0, clickY: 0 };

  const down = (event) => {
    // Only the fresh press counts: holding a key must not re-queue it.
    if (!keys.has(event.code)) pressedQueue.add(event.code);
    keys.add(event.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(event.code)) {
      event.preventDefault();
    }
  };
  const up = (event) => keys.delete(event.code);
  const blur = () => {
    keys.clear();
    pressedQueue.clear();
  };

  const move = (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  };
  const click = (event) => {
    move(event);
    mouse.clicked = true;
    mouse.clickX = mouse.x;
    mouse.clickY = mouse.y;
  };

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', blur);
  canvas.addEventListener('mousemove', move);
  canvas.addEventListener('mousedown', click);

  return {
    keys,
    mouse,
    /** True while the key is held. */
    held(...codes) {
      return codes.some((c) => keys.has(c));
    },
    /** True once when the key was pressed since the last frame; clears it. */
    pressed(code) {
      if (!pressedQueue.has(code)) return false;
      pressedQueue.delete(code);
      return true;
    },
    /** True once for a click since the last frame; clears it. */
    takeClick() {
      if (!mouse.clicked) return null;
      mouse.clicked = false;
      return { x: mouse.clickX, y: mouse.clickY };
    },
  };
}
