/** Choices made on this phone. They are not part of the records, so restores leave them alone. */
const read = (key: string) => localStorage.getItem(`glovebox.${key}`);
const write = (key: string, value: string | null) =>
  value === null
    ? localStorage.removeItem(`glovebox.${key}`)
    : localStorage.setItem(`glovebox.${key}`, value);

export const phoneSettings = {
  get mode() {
    return read('mode') as 'local' | 'server' | null;
  },
  set mode(value) {
    write('mode', value);
  },
  get server() {
    return read('server') ?? '';
  },
  set server(value) {
    write('server', value);
  },
  get walkthroughDone() {
    return read('walkthrough') === 'done';
  },
  set walkthroughDone(value) {
    write('walkthrough', value ? 'done' : null);
    if (value) write('walkthroughSeen', 'yes');
  },
  /** Stays set after a replay is asked for. */
  get walkthroughSeen() {
    return read('walkthroughSeen') === 'yes';
  },
  get lock() {
    return read('lock') === 'on';
  },
  set lock(value) {
    write('lock', value ? 'on' : null);
  },
  get lastBackup() {
    return Number(read('lastBackup')) || null;
  },
  set lastBackup(value) {
    write('lastBackup', value ? String(value) : null);
  }
};
