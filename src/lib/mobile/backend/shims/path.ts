const basename = (value: string) => value.split('/').pop() ?? '';
const extname = (value: string) => {
  const name = basename(value);
  const dot = name.lastIndexOf('.');
  return dot > 0 ? name.slice(dot) : '';
};
const join = (...parts: string[]) => parts.join('/').replace(/\/{2,}/g, '/');
const dirname = (value: string) => value.split('/').slice(0, -1).join('/') || '.';

export default { basename, extname, join, dirname, resolve: join };
export { basename, extname, join, dirname, join as resolve };
