import { describe, expect, it, vi } from "vitest";

// The server is never called: the client and the legacy import are stand-ins
const importOutcome = vi.hoisted(() => ({ error: null as Error | null }));
vi.mock("../api/importLocalData", () => ({
  importLocalDataOnce: async () => { if (importOutcome.error) throw importOutcome.error; return 0; },
}));
vi.mock("../api/client", () => ({
  fetchUniverses: async () => [{ snapshotId: "AF-U-0000-002A" }],
  fetchDiscoveries: async () => [],
  fetchExperiments: async () => [],
  fetchBookmarks: async () => [],
}));

import { loadSavedData } from "../api/library";

describe("loading saved data at start", () => {
  it("loads the Library even when the server refuses the old browser data, and says why", async () => {
    importOutcome.error = new Error("Invalid data");
    const data = await loadSavedData();
    expect(data.universes).toHaveLength(1);
    expect(data.importError).toBe(importOutcome.error);
  });

  it("reports no import error when the import succeeds", async () => {
    importOutcome.error = null;
    expect((await loadSavedData()).importError).toBeNull();
  });
});
