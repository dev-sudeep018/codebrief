import { execFile as execFileCb } from 'node:child_process';
import { promisify } from 'node:util';

const execFile = promisify(execFileCb);
const MAX_BUF = 50 * 1024 * 1024;

export async function isGitRepo(cwd) {
  try {
    await execFile('git', ['rev-parse', '--git-dir'], { cwd });
    return true;
  } catch {
    return false;
  }
}

export async function getTrackedFiles(cwd) {
  try {
    const { stdout } = await execFile('git', ['ls-files'], { cwd, maxBuffer: MAX_BUF });
    const files = stdout.trim().split('\n').filter(Boolean);
    return files.length > 0 ? files : null;
  } catch {
    return null;
  }
}

export async function getLog(cwd, max = 1000) {
  try {
    const { stdout } = await execFile('git', [
      'log',
      `--max-count=${max}`,
      '--format=%an%x00%at%x00%s',
    ], { cwd, maxBuffer: MAX_BUF });

    return stdout.trim().split('\n').filter(Boolean).map(line => {
      const sep1 = line.indexOf('\0');
      const sep2 = line.indexOf('\0', sep1 + 1);
      if (sep1 === -1 || sep2 === -1) return null;
      return {
        author: line.slice(0, sep1),
        date: new Date(parseInt(line.slice(sep1 + 1, sep2)) * 1000),
        subject: line.slice(sep2 + 1),
      };
    }).filter(Boolean);
  } catch {
    return [];
  }
}

export async function getBranch(cwd) {
  try {
    const { stdout } = await execFile('git', ['branch', '--show-current'], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export async function getRemoteUrl(cwd) {
  try {
    const { stdout } = await execFile('git', ['remote', 'get-url', 'origin'], { cwd });
    return stdout.trim() || null;
  } catch {
    return null;
  }
}

export async function getFirstCommitDate(cwd) {
  try {
    const { stdout } = await execFile('git', [
      'log', '--reverse', '--format=%at', '--max-count=1',
    ], { cwd });
    const ts = parseInt(stdout.trim());
    return isNaN(ts) ? null : new Date(ts * 1000);
  } catch {
    return null;
  }
}
