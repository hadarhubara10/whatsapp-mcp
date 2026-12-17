import { execFile } from 'node:child_process';

/** True when a process named exactly "WhatsApp" is running. */
export const isWhatsAppRunning = (): Promise<boolean> =>
  new Promise((resolve) => {
    execFile('/usr/bin/pgrep', ['-x', 'WhatsApp'], (err) => resolve(!err));
  });
