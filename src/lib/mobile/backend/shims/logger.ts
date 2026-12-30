const logger = {
  error: (...args: unknown[]) => console.error(...args),
  warn: (...args: unknown[]) => console.warn(...args),
  info: () => {},
  debug: () => {}
};
export default logger;
export { logger };
export const appAsciiArt = '';
