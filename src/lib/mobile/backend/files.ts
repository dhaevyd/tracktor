/** Where uploads live on the phone. */
export interface FileStore {
  write(name: string, bytes: Uint8Array): Promise<void>;
  read(name: string): Promise<Uint8Array>;
  remove(name: string): Promise<void>;
  list(): Promise<string[]>;
}

let store: FileStore | undefined;

export function setFileStore(next: FileStore): void {
  store = next;
}

export function fileStore(): FileStore {
  if (!store) throw new Error('File storage is not ready');
  return store;
}
