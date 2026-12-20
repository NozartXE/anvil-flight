// Keyboard and mouse flight controls. Keys bank and pitch, Shift/Ctrl
// work the throttle, Space drops a probe; the mouse steers by offset
// from screen centre and a click drops. 1/2/3 pick a sortie, R restarts.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 0.5, y: 0.5, down: false, active: false };
  const pressed = new Set();

  addEventListener("keydown", (e) => {
    if (["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    keys.add(e.code);
  });
  addEventListener("keyup", (e) => keys.delete(e.code));
  canvas.addEventListener("mousemove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener("mousedown", () => { mouse.down = true; pressed.add("MouseDrop"); });
  addEventListener("mouseup", () => { mouse.down = false; });

  const held = (...codes) => codes.some((c) => keys.has(c));

  return {
    read() {
      let turn = (held("KeyD", "ArrowRight") ? 1 : 0) - (held("KeyA", "ArrowLeft") ? 1 : 0);
      let pitch = (held("KeyW", "ArrowUp") ? 1 : 0) - (held("KeyS", "ArrowDown") ? 1 : 0);
      if (mouse.active && turn === 0) turn = Math.max(-1, Math.min(1, (mouse.x - 0.5) * 2.6));
      if (mouse.active && pitch === 0) pitch = Math.max(-1, Math.min(1, (0.52 - mouse.y) * 2.8));
      return {
        turn, pitch,
        throttle: (held("ShiftLeft", "ShiftRight") ? 1 : 0) - (held("ControlLeft", "ControlRight") ? 1 : 0),
        brake: held("KeyB"),
        drop: pressed.has("Space") || pressed.has("MouseDrop"),
      };
    },
    take(code) { const had = pressed.has(code); pressed.delete(code); return had; },
    clearFrame() { pressed.clear(); },
  };
}
