// Remembers the window's size, position and maximised state between runs (pure, unit-tested).
'use strict';
const fs = require('node:fs');

const DEFAULTS = { width: 1366, height: 860, maximized: false };

function load(file) {
  try {
    const s = JSON.parse(fs.readFileSync(file, 'utf8'));
    const ok = n => Number.isFinite(n) && n >= 0 && n < 20000;
    const out = { ...DEFAULTS };
    if (ok(s.width) && s.width >= 800) out.width = Math.round(s.width);
    if (ok(s.height) && s.height >= 560) out.height = Math.round(s.height);
    if (Number.isFinite(s.x) && Number.isFinite(s.y)) { out.x = Math.round(s.x); out.y = Math.round(s.y); }
    out.maximized = s.maximized === true;
    return out;
  } catch { return { ...DEFAULTS }; }
}

// Keep a remembered position only if it is still on one of the screens (a monitor may have been unplugged).
function onScreen(state, displays) {
  if (!Number.isFinite(state.x) || !Number.isFinite(state.y)) return state;
  const visible = displays.some(({ x, y, width, height }) =>
    state.x + 100 > x && state.y + 50 > y && state.x < x + width - 100 && state.y < y + height - 50);
  if (visible) return state;
  const { x, y, ...rest } = state;
  return rest;
}

function save(file, bounds, maximized) {
  try { fs.writeFileSync(file, JSON.stringify({ ...bounds, maximized: Boolean(maximized) })); } catch { /* not fatal */ }
}

module.exports = { DEFAULTS, load, onScreen, save };
