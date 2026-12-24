// input.js — Keyboard + mouse: WASD/panah untuk berkendara, E interaksi,
// M peta, H klakson, U bisu. Mouse: klik tombol di layar akhir + klik minimap
// untuk membuka peta. Semua state dibaca main.js tiap tick.
export function createInput() {
  return {
    up: false, down: false, left: false, right: false,
    keys: new Set(),
    mouseX: 0, mouseY: 0, clicked: false, clickX: 0, clickY: 0,
    pressed: new Set(), // tombol yang baru ditekan sejak tick terakhir (edge)
  };
}

const KEYMAP = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

export function attachInput(input, canvas, onFirstInteract) {
  let interacted = false;
  const markInteract = () => {
    if (!interacted) { interacted = true; if (onFirstInteract) onFirstInteract(); }
  };
  window.addEventListener('keydown', (e) => {
    markInteract();
    const dir = KEYMAP[e.code];
    if (dir) { input[dir] = true; e.preventDefault(); }
    if (!e.repeat) {
      input.keys.add(e.code);
      input.pressed.add(e.code);
    }
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const dir = KEYMAP[e.code];
    if (dir) input[dir] = false;
    input.keys.delete(e.code);
  });
  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.mouseY = ((e.clientY - rect.top) / rect.height) * 720;
  });
  canvas.addEventListener('mousedown', (e) => {
    markInteract();
    const rect = canvas.getBoundingClientRect();
    input.clickX = ((e.clientX - rect.left) / rect.width) * 1280;
    input.clickY = ((e.clientY - rect.top) / rect.height) * 720;
    input.clicked = true;
  });
  window.addEventListener('blur', () => {
    input.up = input.down = input.left = input.right = false;
    input.keys.clear();
  });
}

// Ambil + bersihkan tombol yang baru ditekan (edge-triggered: E, M, H, U, R).
export function consumePressed(input, code) {
  if (input.pressed.has(code)) { input.pressed.delete(code); return true; }
  return false;
}

export function endInputFrame(input) {
  input.pressed.clear();
  input.clicked = false;
}
