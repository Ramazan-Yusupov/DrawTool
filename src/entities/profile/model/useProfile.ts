import { useEffect, useSyncExternalStore } from "react";
import { profileStore } from "./profileStore";

export function useProfile(userId: string | null) {
  const state = useSyncExternalStore(
    profileStore.subscribe,
    profileStore.get,
    profileStore.get,
  );

  useEffect(() => {
    if (userId) void profileStore.load(userId);
    else profileStore.clear();
  }, [userId]);

  return state;
}
