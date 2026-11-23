#!/usr/bin/env node
/* Copies backend/plans.config.json → /plans.json so the app can SHOW prices before/without the backend.
   The server stays the only source for what is charged (create-order ignores client amounts). */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const cfg = JSON.parse(fs.readFileSync(path.join(root, 'backend/plans.config.json'), 'utf8'));
cfg._source = 'static copy of backend/plans.config.json — display only';
fs.writeFileSync(path.join(root, 'plans.json'), JSON.stringify(cfg, null, 1) + '\n');
console.log('plans.json written');
