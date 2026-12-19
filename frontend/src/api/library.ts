// Loads the saved data the app shows at start: the Library, discoveries,
// experiment log and star bookmarks, after sending any data this browser saved
// before the database existed (importLocalData.ts).
//
// The import and the load are kept apart: if the server refuses the old data
// (one record failing its checks refuses the whole batch), the saved data
// still loads, and the refusal is reported. The import is tried again next
// start, since the browser copy is never removed.

import { fetchBookmarks, fetchDiscoveries, fetchExperiments, fetchUniverses } from "./client";
import { importLocalDataOnce } from "./importLocalData";
import type { UniverseMeta, DiscoveryItem } from "../simulation/persistence";
import type { ExperimentRecord } from "../simulation/experiment";
import type { JournalEntry } from "../simulation/journal";

export interface SavedData {
  universes: UniverseMeta[];
  discoveries: DiscoveryItem[];
  experiments: ExperimentRecord[];
  bookmarks: JournalEntry[];
  /** Why the old browser data could not be imported, or null. */
  importError: unknown;
}

/** Import legacy browser data once, then load everything saved. Throws only if the saved data cannot be loaded. */
export async function loadSavedData(): Promise<SavedData> {
  let importError: unknown = null;
  try {
    await importLocalDataOnce();
  } catch (err) {
    importError = err;
  }
  const [universes, discoveries, experiments, bookmarks] =
    await Promise.all([fetchUniverses(), fetchDiscoveries(), fetchExperiments(), fetchBookmarks()]);
  return { universes, discoveries, experiments, bookmarks, importError };
}
