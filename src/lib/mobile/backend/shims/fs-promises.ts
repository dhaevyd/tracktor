import { fileStore } from '../files';

const nameOf = (filePath: string) => filePath.split('/').pop()!;

export const writeFile = (filePath: string, data: Uint8Array) =>
  fileStore().write(nameOf(filePath), new Uint8Array(data));
export const readFile = (filePath: string) => fileStore().read(nameOf(filePath));
export const readdir = () => fileStore().list();
export const unlink = (filePath: string) => fileStore().remove(nameOf(filePath));

// Server-only routes are compiled into the static build's throwaway server bundle and never run.
const unavailable = async (): Promise<never> => {
  throw new Error('Not available on the phone');
};
export const stat = unavailable;
export const mkdir = unavailable;
export const rename = unavailable;
export const rm = unavailable;
export const access = unavailable;
