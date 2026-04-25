import { readdir, readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import * as git from './git.js';

// ── Skip Lists ──────────────────────────────────────────

const SKIP_DIRS = new Set([
  'node_modules', '.git', '.svn', '.hg', 'dist', 'build', 'out', '.out',
  'coverage', '.next', '.nuxt', '__pycache__', '.pytest_cache',
  'vendor', 'target', '.idea', '.vscode', '.DS_Store',
  'venv', '.venv', '.tox', '.mypy_cache', '.ruff_cache',
  '.gradle', '.maven', 'bower_components', '.turbo',
  '.parcel-cache', '.cache', '.sass-cache', 'tmp', 'temp',
  '.angular', '.svelte-kit', '.vercel', '.netlify',
]);

const BINARY_EXTS = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.ico', '.webp', '.bmp', '.tiff', '.svg',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.mp3', '.mp4', '.wav', '.avi', '.mov', '.mkv', '.flac', '.ogg',
  '.zip', '.tar', '.gz', '.rar', '.7z', '.bz2', '.xz',
  '.pdf', '.doc', '.docx', '.xls', '.xlsx', '.ppt', '.pptx',
  '.exe', '.dll', '.so', '.dylib', '.o', '.a', '.lib',
  '.pyc', '.pyo', '.class', '.jar', '.war',
  '.sqlite', '.db', '.sqlite3', '.wasm',
  '.lock', '.lockb',
]);

// ── Language Detection ──────────────────────────────────

const LANG_MAP = {
  '.js': 'JavaScript', '.jsx': 'JavaScript', '.mjs': 'JavaScript', '.cjs': 'JavaScript',
  '.ts': 'TypeScript', '.tsx': 'TypeScript', '.mts': 'TypeScript', '.cts': 'TypeScript',
  '.py': 'Python', '.pyw': 'Python',
  '.rb': 'Ruby', '.erb': 'Ruby',
  '.go': 'Go',
  '.rs': 'Rust',
  '.java': 'Java',
  '.kt': 'Kotlin', '.kts': 'Kotlin',
  '.scala': 'Scala', '.sc': 'Scala',
  '.cs': 'C#',
  '.fs': 'F#', '.fsx': 'F#',
  '.cpp': 'C++', '.cc': 'C++', '.cxx': 'C++', '.hpp': 'C++',
  '.c': 'C', '.h': 'C/C++',
  '.swift': 'Swift',
  '.php': 'PHP',
  '.dart': 'Dart',
  '.lua': 'Lua',
  '.r': 'R',
  '.jl': 'Julia',
  '.ex': 'Elixir', '.exs': 'Elixir',
  '.erl': 'Erlang',
  '.hs': 'Haskell',
  '.ml': 'OCaml', '.mli': 'OCaml',
  '.elm': 'Elm',
  '.clj': 'Clojure', '.cljs': 'Clojure',
  '.vue': 'Vue',
  '.svelte': 'Svelte',
  '.sol': 'Solidity',
  '.zig': 'Zig',
  '.nim': 'Nim',
  '.cr': 'Crystal',
  '.pl': 'Perl', '.pm': 'Perl',
  '.groovy': 'Groovy',
  '.sh': 'Shell', '.bash': 'Shell', '.zsh': 'Shell',
  '.ps1': 'PowerShell',
  '.sql': 'SQL',
  '.proto': 'Protobuf',
  '.graphql': 'GraphQL', '.gql': 'GraphQL',
  '.tf': 'Terraform',
  '.scss': 'SCSS', '.sass': 'Sass', '.less': 'Less', '.css': 'CSS',
  '.html': 'HTML', '.htm': 'HTML',
};

const SKIP_LANG = new Set(['CSS', 'SCSS', 'Sass', 'Less', 'HTML']);

// ── Framework Definitions ───────────────────────────────

const FRAMEWORKS = [
  { name: 'Next.js', cat: 'Framework', files: ['next.config.js', 'next.config.mjs', 'next.config.ts'], deps: ['next'] },
  { name: 'Nuxt', cat: 'Framework', files: ['nuxt.config.js', 'nuxt.config.ts'], deps: ['nuxt'] },
  { name: 'SvelteKit', cat: 'Framework', deps: ['@sveltejs/kit'] },
  { name: 'Remix', cat: 'Framework', deps: ['@remix-run/react'] },
  { name: 'Astro', cat: 'Framework', files: ['astro.config.mjs', 'astro.config.ts'], deps: ['astro'] },
  { name: 'Gatsby', cat: 'Framework', deps: ['gatsby'] },
  { name: 'Angular', cat: 'Framework', files: ['angular.json'], deps: ['@angular/core'] },

  { name: 'React', cat: 'UI', deps: ['react'] },
  { name: 'Vue.js', cat: 'UI', deps: ['vue'] },
  { name: 'Svelte', cat: 'UI', deps: ['svelte'] },
  { name: 'Solid', cat: 'UI', deps: ['solid-js'] },
  { name: 'Preact', cat: 'UI', deps: ['preact'] },
  { name: 'HTMX', cat: 'UI', deps: ['htmx.org'] },

  { name: 'Express', cat: 'Backend', deps: ['express'] },
  { name: 'Fastify', cat: 'Backend', deps: ['fastify'] },
  { name: 'Koa', cat: 'Backend', deps: ['koa'] },
  { name: 'Hono', cat: 'Backend', deps: ['hono'] },
  { name: 'NestJS', cat: 'Backend', deps: ['@nestjs/core'] },
  { name: 'Hapi', cat: 'Backend', deps: ['@hapi/hapi'] },

  { name: 'Electron', cat: 'Desktop', deps: ['electron'] },
  { name: 'Tauri', cat: 'Desktop', deps: ['@tauri-apps/api'] },
  { name: 'React Native', cat: 'Mobile', deps: ['react-native'] },
  { name: 'Expo', cat: 'Mobile', deps: ['expo'] },
  { name: 'Flutter', cat: 'Mobile', files: ['pubspec.yaml'] },

  { name: 'Tailwind CSS', cat: 'Styling', files: ['tailwind.config.js', 'tailwind.config.ts', 'tailwind.config.cjs', 'tailwind.config.mjs'], deps: ['tailwindcss'] },
  { name: 'Styled Components', cat: 'Styling', deps: ['styled-components'] },

  { name: 'Vite', cat: 'Build', files: ['vite.config.js', 'vite.config.ts', 'vite.config.mjs'], deps: ['vite'] },
  { name: 'Webpack', cat: 'Build', files: ['webpack.config.js', 'webpack.config.ts'], deps: ['webpack'] },
  { name: 'esbuild', cat: 'Build', deps: ['esbuild'] },
  { name: 'Rollup', cat: 'Build', files: ['rollup.config.js', 'rollup.config.mjs'], deps: ['rollup'] },
  { name: 'Turbo', cat: 'Build', files: ['turbo.json'], deps: ['turbo'] },

  { name: 'Jest', cat: 'Test', files: ['jest.config.js', 'jest.config.ts', 'jest.config.mjs'], deps: ['jest'] },
  { name: 'Vitest', cat: 'Test', files: ['vitest.config.js', 'vitest.config.ts', 'vitest.config.mjs'], deps: ['vitest'] },
  { name: 'Mocha', cat: 'Test', deps: ['mocha'] },
  { name: 'Playwright', cat: 'Test', deps: ['@playwright/test'] },
  { name: 'Cypress', cat: 'Test', deps: ['cypress'] },
  { name: 'pytest', cat: 'Test', files: ['pytest.ini', 'conftest.py'] },

  { name: 'ESLint', cat: 'Lint', files: ['.eslintrc', '.eslintrc.js', '.eslintrc.json', '.eslintrc.yml', 'eslint.config.js', 'eslint.config.mjs'], deps: ['eslint'] },
  { name: 'Prettier', cat: 'Lint', files: ['.prettierrc', '.prettierrc.js', '.prettierrc.json', 'prettier.config.js', 'prettier.config.mjs'], deps: ['prettier'] },
  { name: 'Biome', cat: 'Lint', files: ['biome.json', 'biome.jsonc'], deps: ['@biomejs/biome'] },
  { name: 'Ruff', cat: 'Lint', files: ['ruff.toml', '.ruff.toml'] },

  { name: 'Django', cat: 'Framework', files: ['manage.py'], deps: ['django', 'Django'] },
  { name: 'Flask', cat: 'Framework', deps: ['flask', 'Flask'] },
  { name: 'FastAPI', cat: 'Framework', deps: ['fastapi'] },
  { name: 'Streamlit', cat: 'Framework', deps: ['streamlit'] },
  { name: 'PyTorch', cat: 'ML', deps: ['torch'] },
  { name: 'TensorFlow', cat: 'ML', deps: ['tensorflow'] },
  { name: 'scikit-learn', cat: 'ML', deps: ['scikit-learn'] },
  { name: 'Pandas', cat: 'Data', deps: ['pandas'] },
  { name: 'NumPy', cat: 'Data', deps: ['numpy'] },

  { name: 'Actix Web', cat: 'Backend', deps: ['actix-web'] },
  { name: 'Axum', cat: 'Backend', deps: ['axum'] },
  { name: 'Rocket', cat: 'Backend', deps: ['rocket'] },
  { name: 'Tokio', cat: 'Runtime', deps: ['tokio'] },

  { name: 'Gin', cat: 'Backend', deps: ['github.com/gin-gonic/gin'] },
  { name: 'Fiber', cat: 'Backend', deps: ['github.com/gofiber/fiber'] },
  { name: 'Echo', cat: 'Backend', deps: ['github.com/labstack/echo'] },
  { name: 'Chi', cat: 'Backend', deps: ['github.com/go-chi/chi'] },

  { name: 'Spring Boot', cat: 'Framework', files: ['pom.xml', 'build.gradle', 'build.gradle.kts'] },
  { name: 'Ruby on Rails', cat: 'Framework', files: ['Gemfile', 'config/routes.rb'] },

  { name: 'Docker', cat: 'Infra', files: ['Dockerfile', 'docker-compose.yml', 'docker-compose.yaml', 'compose.yml', 'compose.yaml'] },
  { name: 'Kubernetes', cat: 'Infra', dirPrefix: 'k8s' },
  { name: 'Terraform', cat: 'Infra', files: ['main.tf'] },
  { name: 'GitHub Actions', cat: 'CI', dirPrefix: '.github/workflows' },
  { name: 'GitLab CI', cat: 'CI', files: ['.gitlab-ci.yml'] },
  { name: 'CircleCI', cat: 'CI', dirPrefix: '.circleci' },

  { name: 'Prisma', cat: 'ORM', files: ['prisma/schema.prisma'], deps: ['@prisma/client'] },
  { name: 'Drizzle', cat: 'ORM', deps: ['drizzle-orm'] },
  { name: 'TypeORM', cat: 'ORM', deps: ['typeorm'] },
  { name: 'Sequelize', cat: 'ORM', deps: ['sequelize'] },
  { name: 'SQLAlchemy', cat: 'ORM', deps: ['sqlalchemy', 'SQLAlchemy'] },

  { name: 'MongoDB', cat: 'Database', deps: ['mongodb', 'mongoose', 'pymongo'] },
  { name: 'Redis', cat: 'Database', deps: ['redis', 'ioredis'] },
  { name: 'PostgreSQL', cat: 'Database', deps: ['pg', 'psycopg2', 'psycopg'] },
];

// ── Directory Purpose Labels ────────────────────────────

const DIR_PURPOSE = {
  'src': 'Source code',
  'lib': 'Library code',
  'app': 'Application code',
  'pages': 'Page routes',
  'api': 'API endpoints',
  'routes': 'Route handlers',
  'controllers': 'Controllers',
  'models': 'Data models',
  'views': 'View templates',
  'templates': 'Templates',
  'components': 'UI components',
  'hooks': 'Custom hooks',
  'composables': 'Composables',
  'utils': 'Utilities',
  'helpers': 'Helper functions',
  'services': 'Service layer',
  'middleware': 'Middleware',
  'config': 'Configuration',
  'test': 'Tests',
  'tests': 'Tests',
  '__tests__': 'Tests',
  'spec': 'Test specs',
  'e2e': 'End-to-end tests',
  'docs': 'Documentation',
  'doc': 'Documentation',
  'public': 'Static assets',
  'static': 'Static files',
  'assets': 'Assets',
  'resources': 'Resources',
  'styles': 'Stylesheets',
  'css': 'Stylesheets',
  'images': 'Images',
  'img': 'Images',
  'fonts': 'Fonts',
  'scripts': 'Scripts',
  'tools': 'Tooling',
  'bin': 'CLI / Executables',
  'cmd': 'Commands',
  'cli': 'CLI interface',
  'core': 'Core logic',
  'internal': 'Internal packages',
  'pkg': 'Packages',
  'packages': 'Monorepo packages',
  'modules': 'Modules',
  'plugins': 'Plugins',
  'extensions': 'Extensions',
  'addons': 'Add-ons',
  'types': 'Type definitions',
  'typings': 'Type definitions',
  'interfaces': 'Interfaces',
  'schemas': 'Schemas',
  'migrations': 'DB migrations',
  'seeds': 'DB seed data',
  'fixtures': 'Test fixtures',
  'mocks': 'Test mocks',
  'locales': 'Translations',
  'i18n': 'Internationalization',
  'proto': 'Protobuf definitions',
  'graphql': 'GraphQL schemas',
  'deploy': 'Deployment',
  'infra': 'Infrastructure',
  'terraform': 'Terraform configs',
  'k8s': 'Kubernetes configs',
  'docker': 'Docker configs',
  '.github': 'GitHub config',
  'examples': 'Examples',
  'demo': 'Demo',
  'sample': 'Samples',
  'benchmark': 'Benchmarks',
  'benches': 'Benchmarks',
  'prisma': 'Prisma schema',
  'supabase': 'Supabase config',
  'server': 'Server code',
  'client': 'Client code',
  'web': 'Web frontend',
  'mobile': 'Mobile app',
  'desktop': 'Desktop app',
  'shared': 'Shared code',
  'common': 'Common utilities',
  'features': 'Feature modules',
  'store': 'State management',
  'stores': 'State stores',
  'state': 'State management',
  'contexts': 'React contexts',
  'providers': 'Providers',
  'layouts': 'Layouts',
  'widgets': 'Widgets',
  'screens': 'Screens',
  'containers': 'Containers',
};

// ── Main Entry ──────────────────────────────────────────

export async function analyzeProject(targetPath, options = {}) {
  const absPath = path.resolve(targetPath);

  const s = await stat(absPath).catch(e => {
    if (e.code === 'ENOENT') throw new Error(`Directory not found: ${absPath}`);
    throw e;
  });
  if (!s.isDirectory()) throw new Error(`Not a directory: ${absPath}`);

  const isRepo = options.useGit !== false && await git.isGitRepo(absPath);

  let files;
  if (isRepo) {
    const tracked = await git.getTrackedFiles(absPath);
    files = tracked || await walkDirectory(absPath);
  } else {
    files = await walkDirectory(absPath);
  }

  const { deps, devDeps, allDeps, projectInfo } = await parseDependencies(absPath);
  const languages = detectLanguages(files);
  const frameworks = detectFrameworks(files, allDeps);
  const architecture = analyzeArchitecture(files);

  let activity = null;
  if (isRepo) {
    const [log, branch, remoteUrl, firstCommit] = await Promise.all([
      git.getLog(absPath),
      git.getBranch(absPath),
      git.getRemoteUrl(absPath),
      git.getFirstCommitDate(absPath),
    ]);
    activity = buildActivity(log, branch, remoteUrl, firstCommit);
  }

  const health = await scoreHealth(absPath, files, frameworks, activity, isRepo);

  return {
    path: absPath,
    projectInfo,
    languages,
    frameworks,
    architecture,
    activity,
    health,
    totalFiles: files.length,
    isGitRepo: isRepo,
    depCount: Object.keys(deps).length + Object.keys(devDeps).length,
  };
}

// ── File Walking ────────────────────────────────────────

async function walkDirectory(basePath, maxFiles = 5000) {
  const files = [];
  await walk(basePath, '', files, 0, maxFiles);
  return files;
}

async function walk(base, rel, files, depth, limit) {
  if (depth > 12 || files.length >= limit) return;

  const full = rel ? path.join(base, rel) : base;
  let entries;
  try {
    entries = await readdir(full, { withFileTypes: true });
  } catch {
    return;
  }

  for (const e of entries) {
    if (files.length >= limit) break;
    const relPath = rel ? rel + '/' + e.name : e.name;

    if (e.isDirectory()) {
      if (!SKIP_DIRS.has(e.name) && !e.name.startsWith('.')) {
        await walk(base, relPath, files, depth + 1, limit);
      }
    } else if (e.isFile()) {
      files.push(relPath);
    }
  }
}

// ── Language Analysis ───────────────────────────────────

function detectLanguages(files) {
  const counts = {};
  let total = 0;

  for (const f of files) {
    if (f.includes('.min.')) continue;
    const ext = extOf(f);
    if (BINARY_EXTS.has(ext)) continue;
    const lang = LANG_MAP[ext];
    if (lang && !SKIP_LANG.has(lang)) {
      counts[lang] = (counts[lang] || 0) + 1;
      total++;
    }
  }

  return Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => ({
      name,
      files: count,
      percent: total > 0 ? Math.round(count / total * 1000) / 10 : 0,
    }));
}

function extOf(filePath) {
  const base = filePath.split('/').pop();
  const dot = base.lastIndexOf('.');
  return dot > 0 ? base.slice(dot).toLowerCase() : '';
}

// ── Framework Detection ─────────────────────────────────

function detectFrameworks(files, allDeps) {
  const fileSet = new Set(files);
  const detected = [];

  for (const fw of FRAMEWORKS) {
    let found = false;

    if (fw.files) {
      for (const f of fw.files) {
        if (fileSet.has(f)) { found = true; break; }
      }
    }

    if (!found && fw.dirPrefix) {
      for (const f of files) {
        if (f.startsWith(fw.dirPrefix + '/') || f === fw.dirPrefix) { found = true; break; }
      }
    }

    if (!found && fw.deps) {
      for (const d of fw.deps) {
        if (d in allDeps) { found = true; break; }
      }
    }

    if (found) detected.push({ name: fw.name, category: fw.cat });
  }

  return detected;
}

// ── Dependency Parsing ──────────────────────────────────

async function parseDependencies(dir) {
  let deps = {};
  let devDeps = {};
  let projectInfo = null;

  // package.json
  const pkgJson = await tryReadJson(path.join(dir, 'package.json'));
  if (pkgJson) {
    projectInfo = {
      name: pkgJson.name || null,
      description: pkgJson.description || null,
      version: pkgJson.version || null,
    };
    Object.assign(deps, pkgJson.dependencies || {});
    Object.assign(devDeps, pkgJson.devDependencies || {});
  }

  // requirements.txt
  const reqTxt = await tryReadText(path.join(dir, 'requirements.txt'));
  if (reqTxt) {
    for (const line of reqTxt.split('\n')) {
      const t = line.trim();
      if (t && !t.startsWith('#') && !t.startsWith('-')) {
        const name = t.split(/[=<>!~;\[]/)[0].trim();
        if (name) deps[name.toLowerCase()] = '*';
      }
    }
  }

  // pyproject.toml
  const pyproj = await tryReadText(path.join(dir, 'pyproject.toml'));
  if (pyproj) {
    const nm = pyproj.match(/^name\s*=\s*"([^"]+)"/m);
    const ds = pyproj.match(/^description\s*=\s*"([^"]+)"/m);
    if (nm && !projectInfo) {
      projectInfo = { name: nm[1], description: ds?.[1] || null, version: null };
    }
    const depBlock = pyproj.match(/dependencies\s*=\s*\[([\s\S]*?)\]/);
    if (depBlock) {
      for (const m of depBlock[1].matchAll(/"([^"]+)"/g)) {
        const name = m[1].split(/[=<>!~;\[]/)[0].trim();
        if (name) deps[name.toLowerCase()] = '*';
      }
    }
  }

  // Cargo.toml
  const cargo = await tryReadText(path.join(dir, 'Cargo.toml'));
  if (cargo) {
    const nm = cargo.match(/^name\s*=\s*"([^"]+)"/m);
    const ds = cargo.match(/^description\s*=\s*"([^"]+)"/m);
    const vs = cargo.match(/^version\s*=\s*"([^"]+)"/m);
    if (nm && !projectInfo) {
      projectInfo = { name: nm[1], description: ds?.[1] || null, version: vs?.[1] || null };
    }
    const depSec = cargo.match(/\[dependencies\]([\s\S]*?)(?:\n\[|$)/);
    if (depSec) {
      for (const m of depSec[1].matchAll(/^([\w][\w-]*)\s*=/gm)) {
        deps[m[1]] = '*';
      }
    }
  }

  // go.mod
  const gomod = await tryReadText(path.join(dir, 'go.mod'));
  if (gomod) {
    const mod = gomod.match(/^module\s+(\S+)/m);
    if (mod && !projectInfo) {
      projectInfo = { name: mod[1].split('/').pop(), description: null, version: null };
    }
    for (const m of gomod.matchAll(/^\t(\S+)\s+/gm)) {
      deps[m[1]] = '*';
    }
  }

  // Gemfile (basic)
  const gemfile = await tryReadText(path.join(dir, 'Gemfile'));
  if (gemfile) {
    for (const m of gemfile.matchAll(/gem\s+['"]([^'"]+)['"]/g)) {
      deps[m[1]] = '*';
    }
  }

  return { deps, devDeps, allDeps: { ...deps, ...devDeps }, projectInfo };
}

async function tryReadJson(filepath) {
  try {
    const raw = await readFile(filepath, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function tryReadText(filepath) {
  try {
    return await readFile(filepath, 'utf-8');
  } catch {
    return null;
  }
}

// ── Architecture ────────────────────────────────────────

function analyzeArchitecture(files) {
  const dirs = {};

  for (const f of files) {
    const parts = f.split('/');
    if (parts.length > 1) {
      const top = parts[0];
      if (!dirs[top]) dirs[top] = { name: top, files: 0, purpose: null };
      dirs[top].files++;
    }
  }

  for (const d of Object.values(dirs)) {
    const lower = d.name.toLowerCase();
    d.purpose = DIR_PURPOSE[d.name] || DIR_PURPOSE[lower] || null;
  }

  return Object.values(dirs)
    .sort((a, b) => {
      if (a.purpose && !b.purpose) return -1;
      if (!a.purpose && b.purpose) return 1;
      return b.files - a.files;
    })
    .slice(0, 15);
}

// ── Git Activity ────────────────────────────────────────

function buildActivity(log, branch, remoteUrl, firstCommit) {
  if (!log.length) {
    return { totalCommits: 0, recentCommits: 0, contributors: [], activeContributors: 0, lastCommit: null, branch, remoteUrl, firstCommit, daysActive: null };
  }

  const now = Date.now();
  const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000;
  const NINETY_DAYS = 90 * 24 * 60 * 60 * 1000;

  const recentCount = log.filter(c => now - c.date.getTime() < THIRTY_DAYS).length;

  const authorMap = {};
  for (const c of log) {
    authorMap[c.author] = (authorMap[c.author] || 0) + 1;
  }

  const contributors = Object.entries(authorMap)
    .sort((a, b) => b[1] - a[1])
    .map(([name, commits]) => ({ name, commits }));

  const activeSet = new Set(
    log.filter(c => now - c.date.getTime() < NINETY_DAYS).map(c => c.author)
  );

  return {
    totalCommits: log.length,
    recentCommits: recentCount,
    contributors,
    activeContributors: activeSet.size,
    lastCommit: log[0]?.date || null,
    branch,
    remoteUrl,
    firstCommit,
    daysActive: firstCommit ? Math.ceil((now - firstCommit.getTime()) / (24 * 60 * 60 * 1000)) : null,
  };
}

// ── Health Score ────────────────────────────────────────

async function scoreHealth(dir, files, frameworks, activity, isRepo) {
  const fileSet = new Set(files);
  const checks = [];

  const has = (...names) => names.some(n => fileSet.has(n));

  checks.push({
    name: 'README',
    pass: has('README.md', 'readme.md', 'README', 'README.rst', 'README.txt', 'Readme.md'),
    weight: 12,
  });

  const testFw = frameworks.some(f => f.category === 'Test');
  const testDir = files.some(f => /^(test|tests|__tests__|spec|e2e)\//i.test(f));
  const testFile = files.some(f => /\.(test|spec)\.[jt]sx?$/.test(f) || /test_\w+\.py$/.test(f) || /_test\.go$/.test(f));
  checks.push({ name: 'Test suite', pass: testFw || testDir || testFile, weight: 15 });

  checks.push({ name: 'CI/CD pipeline', pass: frameworks.some(f => f.category === 'CI'), weight: 10 });

  const typed = files.some(f => f.endsWith('.ts') || f.endsWith('.tsx')) || fileSet.has('tsconfig.json');
  const pyTyped = has('py.typed', 'mypy.ini') || files.some(f => f.endsWith('.pyi'));
  checks.push({ name: 'Type safety', pass: typed || pyTyped, weight: 10 });

  checks.push({ name: 'Linter configured', pass: frameworks.some(f => f.category === 'Lint'), weight: 8 });

  checks.push({
    name: 'License',
    pass: has('LICENSE', 'LICENSE.md', 'LICENSE.txt', 'LICENCE', 'LICENCE.md', 'COPYING'),
    weight: 5,
  });

  checks.push({ name: '.gitignore', pass: has('.gitignore') || !isRepo, weight: 5 });

  checks.push({
    name: 'CONTRIBUTING.md',
    pass: has('CONTRIBUTING.md', 'CONTRIBUTING', 'contributing.md'),
    weight: 3,
  });

  checks.push({
    name: 'Security policy',
    pass: has('SECURITY.md', 'SECURITY', 'security.md'),
    weight: 3,
  });

  let isActive = true;
  if (activity?.lastCommit) {
    const daysSince = (Date.now() - activity.lastCommit.getTime()) / (24 * 60 * 60 * 1000);
    isActive = daysSince < 180;
  }
  checks.push({ name: 'Active development', pass: isActive, weight: 12 });

  checks.push({
    name: 'Documentation',
    pass: files.some(f => /^(docs|doc|documentation)\//i.test(f)),
    weight: 5,
  });

  checks.push({
    name: 'Package manager lock file',
    pass: has('package-lock.json', 'yarn.lock', 'pnpm-lock.yaml', 'bun.lockb', 'Cargo.lock', 'go.sum', 'Gemfile.lock', 'poetry.lock'),
    weight: 4,
  });

  checks.push({
    name: 'Editor config',
    pass: has('.editorconfig'),
    weight: 2,
  });

  const totalWeight = checks.reduce((s, c) => s + c.weight, 0);
  const earned = checks.reduce((s, c) => s + (c.pass ? c.weight : 0), 0);
  const score = Math.round(earned / totalWeight * 100);

  let grade;
  if (score >= 90) grade = 'A';
  else if (score >= 80) grade = 'B';
  else if (score >= 70) grade = 'C';
  else if (score >= 60) grade = 'D';
  else grade = 'F';

  return { score, grade, checks };
}
