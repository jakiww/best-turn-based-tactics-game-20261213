// input.js — mouse and keyboard, translated into plain intentions.
// It knows where the board and buttons are on screen and reports tile
// hovers, tile clicks, button clicks and named keys to main.js, which
// owns every rule about what those intentions mean. Arrow keys (plus
// A/S/D; W stays "wait") walk a keyboard cursor, Enter confirms its tile.

import { COLS, ROWS, TILE, BOARD_X, BOARD_Y } from './config.js';
import { BUTTONS } from './render.js';

export function tileAtPoint(px, py) {
  const x = Math.floor((px - BOARD_X) / TILE);
  const y = Math.floor((py - BOARD_Y) / TILE);
  return x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y } : null;
}

function buttonAtPoint(px, py) {
  for (const [name, b] of Object.entries(BUTTONS)) {
    if (px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) return name;
  }
  return null;
}

export function attachInput(canvas, handlers) {
  // Keyboard cursor: arrows/WASD walk a hover tile across the board and
  // Enter/Space confirms it, so a whole turn can be played without the
  // mouse. It starts mid-board and clamps at the edges.
  let cursor = { x: Math.floor(COLS / 2), y: Math.floor(ROWS / 2) };
  const moveCursor = (dx, dy) => {
    cursor = {
      x: Math.max(0, Math.min(COLS - 1, cursor.x + dx)),
      y: Math.max(0, Math.min(ROWS - 1, cursor.y + dy)),
    };
    handlers.onHover({ ...cursor });
  };
  const toLocal = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      px: (event.clientX - rect.left) * (canvas.width / rect.width),
      py: (event.clientY - rect.top) * (canvas.height / rect.height),
    };
  };
  canvas.addEventListener('mousemove', (event) => {
    const { px, py } = toLocal(event);
    const tile = tileAtPoint(px, py);
    if (tile) cursor = tile;   // mouse and keyboard share one cursor
    handlers.onHover(tile);
  });
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('click', (event) => {
    const { px, py } = toLocal(event);
    const button = buttonAtPoint(px, py);
    if (button) handlers.onButton(button);
    else handlers.onTile(tileAtPoint(px, py));
  });
  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    handlers.onCancel();
  });
  window.addEventListener('keydown', (event) => {
    const k = event.key.toLowerCase();
    if (k === 'arrowleft' || k === 'a') { event.preventDefault(); moveCursor(-1, 0); }
    else if (k === 'arrowright' || k === 'd') { event.preventDefault(); moveCursor(1, 0); }
    else if (k === 'arrowup') { event.preventDefault(); moveCursor(0, -1); }
    else if (k === 'arrowdown' || k === 's') { event.preventDefault(); moveCursor(0, 1); }
    else if (k === 'e') handlers.onButton('endTurn');
    else if (k === 'w' && !event.shiftKey) handlers.onButton('wait');
    else if (k === 'p' || k === 'escape') handlers.onPause();
    else if (k === 'm') handlers.onMute();
    else if (k === 'r') handlers.onRestart();
    else if (k === 'enter' || k === ' ') {
      event.preventDefault();
      // In play, confirm acts on the cursor tile; on menu/end screens the
      // main loop treats it as the primary button. It decides which.
      handlers.onConfirm({ ...cursor });
    }
    else if (k === 'tab') { event.preventDefault(); handlers.onCycle(); }
  });
}
