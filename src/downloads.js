// Downloads (salary slips, CSV exports) are saved like a browser does: into the Downloads folder,
// never overwriting a file that is already there. Pure helpers, unit-tested.
'use strict';
const fs = require('node:fs');
const path = require('node:path');

// A file name Windows accepts: no path separators, reserved characters or trailing dots/spaces.
function safeName(name) {
  const cleaned = String(name || '').replace(/[<>:"/\\|?*\u0000-\u001f]/g, '_').replace(/[. ]+$/, '').trim();
  const base = path.basename(cleaned);
  return /^(con|prn|aux|nul|com\d|lpt\d)(\..*)?$/i.test(base) ? `_${base}` : (base || 'download');
}

// "salary.pdf", then "salary (1).pdf", "salary (2).pdf" ... in the given folder.
function uniquePath(dir, name, exists = fs.existsSync) {
  const file = safeName(name), ext = path.extname(file), stem = file.slice(0, file.length - ext.length);
  let candidate = path.join(dir, file);
  for (let i = 1; exists(candidate) && i < 1000; i++) candidate = path.join(dir, `${stem} (${i})${ext}`);
  return candidate;
}

module.exports = { safeName, uniquePath };
