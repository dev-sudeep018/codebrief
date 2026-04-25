import { analyzeProject } from './analyze.js';
import { renderReport } from './render.js';

export async function run(targetPath, options = {}) {
  const frames = ['⣋', '⣙', '⣹', '⣸', '⣼', '⣴', '⣦', '⣧', '⣇', '⣏'];
  let frameIdx = 0;
  let spinnerText = 'Scanning codebase...';

  const isTTY = process.stdout.isTTY;
  const interval = isTTY ? setInterval(() => {
    const frame = frames[frameIdx++ % frames.length];
    process.stdout.write(`\r  ${frame} ${spinnerText}`);
  }, 80) : null;

  const updateSpinner = (text) => { spinnerText = text; };

  try {
    updateSpinner('Detecting project type...');
    const data = await analyzeProject(targetPath, options);

    if (interval) {
      clearInterval(interval);
      process.stdout.write('\r\x1b[K');
    }

    if (options.json) {
      console.log(JSON.stringify(data, null, 2));
    } else {
      renderReport(data);
    }
  } catch (err) {
    if (interval) {
      clearInterval(interval);
      process.stdout.write('\r\x1b[K');
    }
    throw err;
  }
}
