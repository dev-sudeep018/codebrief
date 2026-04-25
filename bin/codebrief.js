#!/usr/bin/env node

import { run } from '../src/index.js';

const args = process.argv.slice(2);

if (args.includes('--no-color')) process.env.NO_COLOR = '1';

if (args.includes('--help') || args.includes('-h')) {
  console.log(`
  codebrief — Instant codebase intelligence. Zero dependencies.

  Usage:
    codebrief [path] [options]

  Options:
    --json        Output raw JSON
    --no-git      Skip git analysis
    --no-color    Disable colors
    -h, --help    Show help
    -v, --version Show version

  Examples:
    codebrief                Analyze current directory
    codebrief ./my-project   Analyze specific project
    codebrief --json         Machine-readable output
    codebrief /path --no-git Skip git history analysis
`);
  process.exit(0);
}

if (args.includes('--version') || args.includes('-v')) {
  console.log('1.0.0');
  process.exit(0);
}

const targetPath = args.find(a => !a.startsWith('-')) || '.';
const options = {
  json: args.includes('--json'),
  useGit: !args.includes('--no-git'),
};

run(targetPath, options).catch(err => {
  console.error(`\n  Error: ${err.message}`);
  process.exit(1);
});
