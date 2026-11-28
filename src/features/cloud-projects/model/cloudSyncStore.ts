import { useSyncExternalStore } from "react";

export type CloudSyncState =
  | { status: "local" }
  | { status: "offline" }
  | { status: "syncing" }
  | { status: "synced"; syncedAt: number }
  | { status: "error"; message: string };

type Listener = () => void;

let state: CloudSyncState = { status: "local" };
const listeners = new Set<Listener>();

export const cloudSyncStore = {
  get() {
    return state;
  },
  set(nextState: CloudSyncState) {
    state = nextState;
    listeners.forEach((listener) => listener());
  },
  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function useCloudSyncState() {
  return useSyncExternalStore(
    cloudSyncStore.subscribe,
    cloudSyncStore.get,
    cloudSyncStore.get,
  );
}

