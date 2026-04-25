// ── ANSI Color Helpers (zero dependencies) ─────────────

const NO_COLOR = !!process.env.NO_COLOR || !process.stdout.isTTY;

function ansi(code) {
  return s => NO_COLOR ? String(s) : `\x1b[${code}m${s}\x1b[0m`;
}

const c = {
  bold: ansi('1'),
  dim: ansi('2'),
  italic: ansi('3'),
  red: ansi('31'),
  green: ansi('32'),
  yellow: ansi('33'),
  blue: ansi('34'),
  magenta: ansi('35'),
  cyan: ansi('36'),
  white: ansi('37'),
  gray: ansi('90'),
  boldCyan: ansi('1;36'),
  boldWhite: ansi('1;37'),
  boldBlue: ansi('1;34'),
  boldGreen: ansi('1;32'),
  boldRed: ansi('1;31'),
  boldYellow: ansi('1;33'),
  boldMagenta: ansi('1;35'),
};

const FULL = '█';
const EMPTY = '░';
const CHECK = '✔';
const WARN = '⚠';
const CROSS = '✗';
const DOT = '●';
const SEP = '─';

// ── Language Colors ─────────────────────────────────────

const LANG_COLORS = {
  'TypeScript': c.blue,
  'JavaScript': c.yellow,
  'Python': c.green,
  'Rust': c.red,
  'Go': c.cyan,
  'Java': c.red,
  'Kotlin': c.magenta,
  'C#': c.magenta,
  'C++': c.blue,
  'C': c.gray,
  'C/C++': c.gray,
  'Ruby': c.red,
  'PHP': c.magenta,
  'Swift': c.red,
  'Dart': c.cyan,
  'Elixir': c.magenta,
  'Haskell': c.magenta,
  'Scala': c.red,
  'Shell': c.green,
  'PowerShell': c.blue,
  'Lua': c.blue,
  'Zig': c.yellow,
  'Nim': c.yellow,
  'Julia': c.magenta,
  'Clojure': c.green,
  'Erlang': c.red,
  'OCaml': c.yellow,
  'F#': c.cyan,
  'Crystal': c.gray,
  'Vue': c.green,
  'Svelte': c.red,
  'SQL': c.blue,
  'Terraform': c.magenta,
  'GraphQL': c.magenta,
  'Protobuf': c.gray,
  'Solidity': c.gray,
  'Groovy': c.cyan,
  'Perl': c.cyan,
};

// ── Main Render ─────────────────────────────────────────

export function renderReport(data) {
  const out = [];
  const w = Math.min(process.stdout.columns || 72, 72);

  out.push('');
  out.push(`  ${c.boldCyan(DOT)} ${c.bold('CODEBRIEF')}`);
  out.push(`  ${c.dim('Instant Codebase Intelligence')}`);
  out.push('');

  // ── Project Info ──
  if (data.projectInfo?.name) {
    let line = `  ${c.boldWhite(data.projectInfo.name)}`;
    if (data.projectInfo.version) line += ` ${c.dim('v' + data.projectInfo.version)}`;
    out.push(line);
  }
  if (data.projectInfo?.description) {
    out.push(`  ${c.dim('"' + data.projectInfo.description + '"')}`);
  }
  out.push(`  ${c.dim(data.path)}`);

  const meta = [];
  meta.push(`${data.totalFiles} files`);
  if (data.isGitRepo) meta.push('git');
  if (data.depCount > 0) meta.push(`${data.depCount} deps`);
  out.push(`  ${c.dim(meta.join(' │ '))}`);
  out.push('');

  // ── Stack ──
  if (data.languages.length > 0) {
    out.push(sectionHeader('STACK', w));
    out.push('');

    const langs = data.languages.slice(0, 8);
    const maxName = Math.max(...langs.map(l => l.name.length));
    const barW = 20;

    for (const lang of langs) {
      const name = lang.name.padEnd(maxName);
      const filled = Math.max(1, Math.round(lang.percent / 100 * barW));
      const bar = FULL.repeat(Math.min(filled, barW)) + EMPTY.repeat(Math.max(0, barW - filled));
      const pct = (lang.percent.toFixed(1) + '%').padStart(6);
      const cnt = c.dim(`(${lang.files})`);
      const colorFn = LANG_COLORS[lang.name] || c.white;
      out.push(`  ${c.bold(name)}  ${colorFn(bar)}  ${pct}  ${cnt}`);
    }

    if (data.languages.length > 8) {
      out.push(`  ${c.dim(`... and ${data.languages.length - 8} more`)}`);
    }
    out.push('');
  }

  // ── Frameworks ──
  if (data.frameworks.length > 0) {
    const grouped = {};
    for (const fw of data.frameworks) {
      const cat = fw.category;
      if (!grouped[cat]) grouped[cat] = [];
      grouped[cat].push(fw.name);
    }

    const catOrder = ['Framework', 'UI', 'Backend', 'Mobile', 'Desktop', 'Styling', 'Build', 'Test', 'Lint', 'ORM', 'Database', 'ML', 'Data', 'Runtime', 'Infra', 'CI'];
    for (const cat of catOrder) {
      if (grouped[cat]) {
        const label = c.dim((cat + ':').padEnd(12));
        const names = grouped[cat].map(n => c.white(n)).join(c.dim(' · '));
        out.push(`  ${label}${names}`);
      }
    }
    out.push('');
  }

  // ── Architecture ──
  if (data.architecture.length > 0) {
    out.push(sectionHeader('ARCHITECTURE', w));
    out.push('');

    const dirs = data.architecture.slice(0, 12);
    for (let i = 0; i < dirs.length; i++) {
      const d = dirs[i];
      const isLast = i === dirs.length - 1;
      const prefix = isLast ? '└── ' : '├── ';
      const dirName = c.boldBlue(d.name + '/');
      const count = c.dim(`(${d.files})`);
      const purpose = d.purpose ? c.dim(d.purpose) : '';
      out.push(`  ${prefix}${dirName}  ${count}  ${purpose}`);
    }
    out.push('');
  }

  // ── Activity ──
  if (data.activity && data.activity.totalCommits > 0) {
    out.push(sectionHeader('ACTIVITY', w));
    out.push('');

    const a = data.activity;

    const parts = [];
    if (a.branch) parts.push(`Branch: ${c.cyan(a.branch)}`);
    parts.push(`Commits: ${c.white(String(a.totalCommits))}`);
    if (a.activeContributors > 0) {
      parts.push(`Active: ${c.white(String(a.activeContributors))} contributor${a.activeContributors !== 1 ? 's' : ''}`);
    }
    out.push(`  ${parts.join(c.dim('  │  '))}`);

    if (a.lastCommit) {
      out.push(`  Last commit: ${c.white(timeAgo(a.lastCommit))}`);
    }
    if (a.daysActive) {
      out.push(`  Project age: ${c.white(formatDays(a.daysActive))}`);
    }
    out.push('');

    const topC = a.contributors.slice(0, 5);
    if (topC.length > 0) {
      const maxLen = Math.max(...topC.map(x => x.name.length));
      const maxCommits = topC[0].commits;
      const cBarW = 20;

      for (const contrib of topC) {
        const name = contrib.name.padEnd(maxLen);
        const filled = Math.max(1, Math.round(contrib.commits / maxCommits * cBarW));
        const bar = FULL.repeat(Math.min(filled, cBarW)) + EMPTY.repeat(Math.max(0, cBarW - filled));
        out.push(`  ${c.white(name)}  ${c.green(bar)}  ${contrib.commits}`);
      }
      out.push('');
    }
  }

  // ── Health ──
  if (data.health) {
    out.push(sectionHeader('HEALTH', w));
    out.push('');

    const h = data.health;
    const gradeColor = h.grade === 'A' ? c.boldGreen
      : h.grade === 'B' ? c.boldCyan
      : h.grade === 'C' ? c.boldYellow
      : c.boldRed;

    const sBarW = 30;
    const sFilled = Math.round(h.score / 100 * sBarW);
    const sBar = FULL.repeat(sFilled) + EMPTY.repeat(sBarW - sFilled);

    out.push(`  Score: ${c.boldWhite(h.score + '/100')}  Grade: ${gradeColor(h.grade)}`);
    out.push(`  ${gradeColor(sBar)}`);
    out.push('');

    const passing = h.checks.filter(x => x.pass);
    const failing = h.checks.filter(x => !x.pass);

    for (const ch of passing) {
      out.push(`  ${c.green(CHECK)} ${ch.name}`);
    }
    for (const ch of failing) {
      const icon = ch.weight >= 10 ? c.red(CROSS) : c.yellow(WARN);
      out.push(`  ${icon} ${c.dim(ch.name)}`);
    }
    out.push('');
  }

  // ── Footer ──
  const sepLen = Math.min(w - 4, 48);
  out.push(`  ${c.dim(SEP.repeat(sepLen))}`);
  out.push(`  ${c.dim('Generated by')} ${c.bold('CodeBrief')} ${c.dim('— github.com/dev-sudeep018/codebrief')}`);
  out.push('');

  console.log(out.join('\n'));
}

// ── Helpers ─────────────────────────────────────────────

function sectionHeader(title, width) {
  const lineLen = Math.max(4, Math.min(width - 4, 48) - title.length - 1);
  return `  ${c.boldWhite(title)} ${c.dim(SEP.repeat(lineLen))}`;
}

function timeAgo(date) {
  const secs = Math.floor((Date.now() - date.getTime()) / 1000);
  if (secs < 60) return 'just now';
  if (secs < 3600) return `${Math.floor(secs / 60)} minutes ago`;
  if (secs < 86400) return `${Math.floor(secs / 3600)} hours ago`;
  if (secs < 2592000) return `${Math.floor(secs / 86400)} days ago`;
  if (secs < 31536000) return `${Math.floor(secs / 2592000)} months ago`;
  return `${Math.floor(secs / 31536000)} years ago`;
}

function formatDays(days) {
  if (days < 30) return `${days} day${days !== 1 ? 's' : ''}`;
  if (days < 365) {
    const m = Math.floor(days / 30);
    return `${m} month${m !== 1 ? 's' : ''}`;
  }
  const y = Math.floor(days / 365);
  const m = Math.floor((days % 365) / 30);
  if (m > 0) return `${y}y ${m}m`;
  return `${y} year${y !== 1 ? 's' : ''}`;
}
