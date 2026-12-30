import { parseSaved, type SavedWork } from "./saved-work";

export interface StoredWork {
  saved: SavedWork | null;
  /** How often saved work was cleared in this browser. null when storage does not work. */
  clears: number | null;
}

/** Where the saved copy lives. No method throws, so the app also works without storage. */
export interface WorkStore {
  read(login: string): Promise<StoredWork>;
  /** Refuses with "cleared" if someone signed out since `clears` was read. */
  write(saved: SavedWork, clears: number | null): Promise<"saved" | "cleared" | "failed">;
  deleteOthers(login: string): Promise<void>;
  clear(): Promise<void>;
}

const DATABASE = "courtside";
/** One entry per person, by login. */
const WORK = "work";
/** Holds only the number of clears. */
const META = "meta";
const CLEARS = "clears";
/** Some browsers never answer when storage is blocked. */
const TIMEOUT_MS = 3_000;

/** IndexedDB, because localStorage is too small for a long history. */
export const browserWorkStore: WorkStore = {
  async read(login) {
    const read = await inTransaction("readonly", async (work, meta) => {
      const [value, clears] = await Promise.all([
        answer<unknown>(work.get(login)),
        answer<number | undefined>(meta.get(CLEARS)),
      ]);
      return { saved: parseSaved(value, login), clears: clears ?? 0 };
    });
    return read ?? { saved: null, clears: null };
  },

  async write(saved, clears) {
    if (clears === null) return "failed";
    // One transaction, so a sign-out in another tab cannot slip in between.
    const result = await inTransaction("readwrite", async (work, meta) => {
      const current = (await answer<number | undefined>(meta.get(CLEARS))) ?? 0;
      if (current !== clears) return "cleared" as const;
      work.put(saved, saved.login);
      return "saved" as const;
    });
    return result ?? "failed";
  },

  async deleteOthers(login) {
    await inTransaction("readwrite", async (work) => {
      const keys = await answer(work.getAllKeys());
      for (const key of keys) if (key !== login) work.delete(key);
    });
  },

  async clear() {
    await inTransaction("readwrite", async (work, meta) => {
      work.clear();
      const clears = await answer<number | undefined>(meta.get(CLEARS));
      meta.put((clears ?? 0) + 1, CLEARS);
    });
  },
};

/** Runs `work` in one transaction. null when storage is blocked, full or too slow. */
async function inTransaction<T>(
  mode: IDBTransactionMode,
  work: (work: IDBObjectStore, meta: IDBObjectStore) => Promise<T>,
): Promise<T | null> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooSlow = new Promise<null>((resolve) => {
    timer = setTimeout(() => resolve(null), TIMEOUT_MS);
  });
  try {
    return await Promise.race([transact(mode, work), tooSlow]);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function transact<T>(
  mode: IDBTransactionMode,
  work: (work: IDBObjectStore, meta: IDBObjectStore) => Promise<T>,
): Promise<T> {
  const database = await open();
  try {
    const transaction = database.transaction([WORK, META], mode);
    const finished = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(transaction.error);
    });
    const [result] = await Promise.all([
      work(transaction.objectStore(WORK), transaction.objectStore(META)),
      finished,
    ]);
    return result;
  } finally {
    database.close();
  }
}

function open(): Promise<IDBDatabase> {
  const request = indexedDB.open(DATABASE, 1);
  request.onupgradeneeded = () => {
    request.result.createObjectStore(WORK);
    request.result.createObjectStore(META);
  };
  return answer(request);
}

function answer<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
