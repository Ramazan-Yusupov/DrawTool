import { useEffect } from "react";
import { sceneStore } from "@/entities/scene";
import { toolStore } from "@/entities/tool";
import { viewportStore } from "@/entities/viewport";
import { toolSettingsStore } from "@/features/change-style";
import { projectStore } from "@/features/projects";
import { debounce } from "@/shared/lib";
import { workspacePersistenceStore } from "./workspacePersistenceStore";

/** Keeps browser projects and an optional connected backup folder in sync. */
export function useWorkspaceAutoSave() {
  useEffect(() => {
    void workspacePersistenceStore.initialize();
    let sceneHydrationVersion = projectStore.getSceneHydrationVersion();
    let viewportHydrationVersion = sceneHydrationVersion;
    let projectHydrationVersion = sceneHydrationVersion;

    const persist = debounce(() => {
      void workspacePersistenceStore.saveNow();
    }, 650);

    const unsubscribers = [
      sceneStore.subscribe(() => {
        const nextVersion = projectStore.getSceneHydrationVersion();
        if (nextVersion !== sceneHydrationVersion) {
          sceneHydrationVersion = nextVersion;
          return;
        }
        persist();
      }),
      viewportStore.subscribe(() => {
        const nextVersion = projectStore.getSceneHydrationVersion();
        if (nextVersion !== viewportHydrationVersion) {
          viewportHydrationVersion = nextVersion;
          return;
        }
        persist();
      }),
      projectStore.subscribe(() => {
        const nextVersion = projectStore.getSceneHydrationVersion();
        if (nextVersion !== projectHydrationVersion) {
          projectHydrationVersion = nextVersion;
          return;
        }
        persist();
      }),
      toolStore.subscribe(persist),
      toolSettingsStore.subscribe(persist),
    ];

    function flush() {
      persist.flush();
    }

    window.addEventListener("pagehide", flush);

    return () => {
      persist.flush();
      window.removeEventListener("pagehide", flush);
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    };
  }, []);
}
