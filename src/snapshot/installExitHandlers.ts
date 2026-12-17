/**
 * Runs `dispose` when the process ends. SIGINT/SIGTERM handlers replace the
 * default exit, so they exit explicitly after disposing.
 */
export function installExitHandlers(dispose: () => void): void {
  process.on('exit', dispose);
  for (const signal of ['SIGINT', 'SIGTERM'] as const) {
    process.on(signal, () => {
      dispose();
      process.exit(0);
    });
  }
}
