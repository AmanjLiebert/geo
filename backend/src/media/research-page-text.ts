import { execFile } from 'node:child_process';

const MAX_TEXT_BYTES = 64 * 1024;

/** Read only pixels already approved for delivery. Embedded PDF text can include hidden layers. */
export function recognizeResearchPage(image: Buffer, languages: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const child = execFile(
      'tesseract',
      ['stdin', 'stdout', '--dpi', '150', '-l', languages],
      { encoding: 'utf8', timeout: 8_000, maxBuffer: MAX_TEXT_BYTES, windowsHide: true },
      (error, stdout) => {
        if (error) reject(new Error('Research page recognition failed.', { cause: error }));
        else resolve(stdout.replace(/\f/g, '\n').trim());
      },
    );
    // The process callback reports startup failures and early exits.
    child.stdin?.on('error', () => undefined);
    child.stdin?.end(image);
  });
}
