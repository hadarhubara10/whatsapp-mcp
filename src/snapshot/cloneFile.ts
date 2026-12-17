import { execFile } from 'node:child_process';

export type CopyFileFn = (src: string, dest: string) => Promise<void>;

/**
 * APFS clone of one file. The only operation ever performed on WhatsApp's files.
 * A failed `cp` rejects with its stderr (a path and an error text, never content).
 */
export const cloneFile: CopyFileFn = (src, dest) =>
  new Promise((resolve, reject) => {
    execFile('/bin/cp', ['-c', src, dest], (err, _stdout, stderr) => {
      if (err) reject(new Error(stderr.trim() || err.message));
      else resolve();
    });
  });
