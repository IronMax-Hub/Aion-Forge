// The app's saved data (Library, discoveries, experiment log, star bookmarks)
// and every operation on it, moved out of App.tsx so storage is one job in one
// place. Each operation runs through withStorage: on failure the reason shows
// in the status bar instead of the change.

import { useCallback, useEffect, useState } from "react";
import * as api from "../api/client";
import { loadSavedData } from "../api/library";
import { importUniverseFromFile } from "../simulation/persistence";
import type { UniverseMeta, DiscoveryItem } from "../simulation/persistence";
import type { ExperimentRecord } from "../simulation/experiment";
import { makeJournalEntry } from "../simulation/journal";
import type { JournalEntry } from "../simulation/journal";
import type { Star } from "../simulation/star";

function storageErrorMessage(err: unknown): string {
  return err instanceof api.StorageError ? err.message : "Saving failed";
}

export function useLibrary() {
  const [gallery,      setGallery]      = useState<UniverseMeta[]>([]);
  const [discoveries,  setDiscoveries]  = useState<DiscoveryItem[]>([]);
  const [experiments,  setExperiments]  = useState<ExperimentRecord[]>([]);
  const [bookmarks,    setBookmarks]    = useState<JournalEntry[]>([]);
  const [storageError, setStorageError] = useState<string | null>(null);

  /** Run a database operation; on failure show why in the status bar instead of saving. */
  const withStorage = useCallback(async (operation: () => Promise<void>) => {
    try {
      await operation();
      setStorageError(null);
    } catch (err) {
      setStorageError(storageErrorMessage(err));
    }
  }, []);

  const refreshGallery = useCallback(async () => {
    const [universes, found] = await Promise.all([api.fetchUniverses(), api.fetchDiscoveries()]);
    setGallery(universes);
    setDiscoveries(found);
  }, []);

  // Load saved data once, after importing any data this browser saved before the database existed
  useEffect(() => {
    if (!api.STORAGE_ENABLED) return;
    let cancelled = false;
    loadSavedData()
      .then((data) => {
        if (cancelled) return;
        setGallery(data.universes);
        setDiscoveries(data.discoveries);
        setExperiments(data.experiments);
        setBookmarks(data.bookmarks);
        setStorageError(data.importError === null ? null
          : `older browser data could not be imported (${storageErrorMessage(data.importError)})`);
      })
      .catch((err) => { if (!cancelled) setStorageError(storageErrorMessage(err)); });
    return () => { cancelled = true; };
  }, []);

  const saveUniverse = useCallback((meta: UniverseMeta) => withStorage(async () => {
    await api.saveUniverse(meta);
    await refreshGallery();
  }), [refreshGallery, withStorage]);

  /** Add a universe from an exported file, unless the Library already holds it counted under the same or newer rules. */
  const importFile = useCallback(async (file: File) => {
    const meta = await importUniverseFromFile(file);
    if (!meta) { setStorageError("That file is not a saved Aion Forge universe"); return; }
    const saved = gallery.find((u) => u.snapshotId === meta.snapshotId);
    // Re-saving would roll its counts back to the file's older rules
    if (saved && saved.rulesVersion >= meta.rulesVersion) { setStorageError("That universe is already in the Library"); return; }
    await saveUniverse(meta);
  }, [gallery, saveUniverse]);

  const saveExperiment = useCallback((record: ExperimentRecord, onSaved: () => void) => withStorage(async () => {
    await api.saveExperiment(record);
    setExperiments(await api.fetchExperiments());
    onSaved();
  }), [withStorage]);

  const saveDiscovery = useCallback((item: DiscoveryItem) => withStorage(async () => {
    await api.saveDiscovery(item);
    await refreshGallery();
  }), [refreshGallery, withStorage]);

  const toggleFavorite = (meta: UniverseMeta) => withStorage(async () => {
    await api.updateUniverse(meta.snapshotId, { isFavorite: !meta.isFavorite });
    await refreshGallery();
  });

  const renameUniverse = (snapshotId: string, name: string) => withStorage(async () => {
    await api.updateUniverse(snapshotId, { name });
    await refreshGallery();
  });

  const removeUniverse = (snapshotId: string) => withStorage(async () => {
    await api.deleteUniverse(snapshotId);
    await refreshGallery();
  });

  const removeDiscovery = (id: string) => withStorage(async () => {
    await api.deleteDiscovery(id);
    await refreshGallery();
  });

  const isBookmarked = (star: Star, galaxySeed: number) =>
    bookmarks.some((b) => b.starId === star.id && b.galaxySeed === galaxySeed);

  const toggleBookmark = (star: Star, galaxySeed: number) => {
    const bookmarked = isBookmarked(star, galaxySeed);
    return withStorage(async () => {
      if (bookmarked) await api.deleteBookmark(galaxySeed, star.id);
      else            await api.saveBookmark(makeJournalEntry(star, galaxySeed));
      setBookmarks(await api.fetchBookmarks());
    });
  };

  return {
    gallery, discoveries, experiments, storageError, setStorageError,
    withStorage, refreshGallery, saveUniverse, importFile, saveExperiment, saveDiscovery,
    toggleFavorite, renameUniverse, removeUniverse, removeDiscovery, isBookmarked, toggleBookmark,
  };
}
