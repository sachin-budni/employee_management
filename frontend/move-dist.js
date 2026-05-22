const fs = require('fs');
const path = require('path');

const src = path.join(__dirname, 'dist', 'browser');
const dest = path.join(__dirname, 'dist');

fs.readdirSync(src).forEach(file => {
  fs.renameSync(path.join(src, file), path.join(dest, file));
});

// FIX: Replace fs.rmdirSync with fs.rmSync
fs.rmSync(src, { recursive: true, force: true });