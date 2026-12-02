// Keyboard and mouse input. One clear job: turn raw events into a tidy
// input snapshot the game loop reads (move vector, aim point, fire edge).

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    mouseX: canvas.width / 2,
    mouseY: canvas.height / 2 - 120,
    mouseDown: false,
    // True for exactly one update after a fresh press (click or Space).
    firePressed: false,
    // True for exactly one update after Enter / R / P / M.
    enterPressed: false,
    restartPressed: false,
    pausePressed: false,
    mutePressed: false,
    usingMouse: false,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (canvas.width / rect.width),
      y: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  }

  window.addEventListener('keydown', (event) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    input.keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') input.firePressed = true;
    if (event.key === 'Enter') input.enterPressed = true;
    if (event.key === 'r' || event.key === 'R') input.restartPressed = true;
    if (event.key === 'p' || event.key === 'P') input.pausePressed = true;
    if (event.key === 'm' || event.key === 'M') input.mutePressed = true;
  });
  window.addEventListener('keyup', (event) => {
    input.keys.delete(event.key.toLowerCase());
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.usingMouse = true;
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    input.mouseX = p.x;
    input.mouseY = p.y;
    input.mouseDown = true;
    input.firePressed = true;
    input.usingMouse = true;
  });
  window.addEventListener('mouseup', () => {
    input.mouseDown = false;
  });

  // Direction from WASD / arrow keys, normalised.
  input.moveVector = function () {
    let x = 0;
    let y = 0;
    if (input.keys.has('a') || input.keys.has('arrowleft')) x -= 1;
    if (input.keys.has('d') || input.keys.has('arrowright')) x += 1;
    if (input.keys.has('w') || input.keys.has('arrowup')) y -= 1;
    if (input.keys.has('s') || input.keys.has('arrowdown')) y += 1;
    const len = Math.hypot(x, y);
    if (len > 0) {
      x /= len;
      y /= len;
    }
    return { x, y };
  };

  input.hasMoveKeys = function () {
    return ['a', 'd', 'w', 's', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']
      .some((k) => input.keys.has(k));
  };

  // Consume the one-frame edge flags after the loop has read them.
  input.consumeEdges = function () {
    input.firePressed = false;
    input.enterPressed = false;
    input.restartPressed = false;
    input.pausePressed = false;
    input.mutePressed = false;
  };

  return input;
}
