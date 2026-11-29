import { useEffect } from "react";
import { sceneStore } from "@/entities/scene";
import {
  cancelIdleCallback,
  debounce,
  scheduleIdleCallback,
} from "@/shared/lib";
import { saveSceneToLocalStorage } from "../api/localSceneRepository";
import { projectStore } from "@/features/projects";
import { saveScene } from "./saveScene";

/** Persists the active project and a local recovery copy after scene changes. */
export function useAutoSave() {
  useEffect(() => {
    let pendingSaveHandle: number | null = null;
    let sceneHydrationVersion = projectStore.getSceneHydrationVersion();

    const persist = debounce(() => {
      saveSceneToLocalStorage(sceneStore.get().elements);

      if (pendingSaveHandle !== null) {
        cancelIdleCallback(pendingSaveHandle);
      }

      pendingSaveHandle = scheduleIdleCallback(() => {
        pendingSaveHandle = null;
        void saveScene();
      }, 800);
    }, 240);

    const unsubscribe = sceneStore.subscribe(() => {
      const nextHydrationVersion = projectStore.getSceneHydrationVersion();
      if (nextHydrationVersion !== sceneHydrationVersion) {
        sceneHydrationVersion = nextHydrationVersion;
        return;
      }
      persist();
    });

    return () => {
      persist.flush();

      if (pendingSaveHandle !== null) {
        cancelIdleCallback(pendingSaveHandle);
      }

      unsubscribe();
    };
  }, []);
}
