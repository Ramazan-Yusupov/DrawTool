import { useEffect } from "react";
import { sessionStore } from "@/entities/session";
import {
  clearProjectDeletions,
  getProjectDeletions,
  MAX_PROJECTS,
  projectStore,
} from "@/features/projects";
import type { DrawToolProject } from "@/features/projects";
import { debounce } from "@/shared/lib";
import {
  loadCloudProjects,
  uploadCloudDeletions,
  uploadCloudProjects,
} from "./cloudProjectRepository";
import { cloudSyncStore } from "./cloudSyncStore";

function syncErrorMessage(reason: unknown) {
  return reason instanceof Error
    ? reason.message
    : "Не удалось сохранить проект в облаке.";
}

export function mergeProjects(
  localProjects: DrawToolProject[],
  cloudProjects: DrawToolProject[],
  deletions: Array<{ deletedAt: number; id: string }> = [],
) {
  const deletionById = new Map(deletions.map((deletion) => [deletion.id, deletion.deletedAt]));
  const projectsById = new Map(localProjects.map((project) => [project.id, project]));

  cloudProjects.forEach((cloudProject) => {
    const localProject = projectsById.get(cloudProject.id);
    if (!localProject || cloudProject.updatedAt > localProject.updatedAt) {
      projectsById.set(cloudProject.id, cloudProject);
    }
  });

  projectsById.forEach((project, id) => {
    if ((deletionById.get(id) ?? 0) >= project.updatedAt) projectsById.delete(id);
  });

  return [...projectsById.values()]
    .sort((left, right) => right.updatedAt - left.updatedAt)
    .slice(0, MAX_PROJECTS);
}

/** Merges the browser workspace into the authenticated user's Supabase account. */
export function useCloudProjectSync() {
  useEffect(() => {
    let disposed = false;
    let activeUserId: string | null = null;
    let syncing = false;
    let uploading = false;

    const upload = debounce(async () => {
      const session = sessionStore.get();
      if (disposed || session.status !== "authenticated" || syncing || uploading) return;

      uploading = true;
      cloudSyncStore.set({ status: "syncing" });
      try {
        const deletions = getProjectDeletions();
        await uploadCloudDeletions(deletions);
        clearProjectDeletions(deletions.map(({ id }) => id));
        await uploadCloudProjects(session.user.id, await projectStore.getWorkspaceProjects());
        cloudSyncStore.set({ status: "synced", syncedAt: Date.now() });
      } catch (reason) {
        cloudSyncStore.set(
          navigator.onLine
            ? { status: "error", message: syncErrorMessage(reason) }
            : { status: "offline" },
        );
      } finally {
        uploading = false;
      }
    }, 1_200);

    async function synchronize() {
      const session = sessionStore.get();
      if (
        disposed ||
        session.status !== "authenticated" ||
        !projectStore.get().isReady ||
        syncing ||
        activeUserId === session.user.id
      ) {
        return;
      }

      syncing = true;
      activeUserId = session.user.id;
      cloudSyncStore.set({ status: "syncing" });
      try {
        const localProjects = await projectStore.getWorkspaceProjects();
        const cloud = await loadCloudProjects(session.user.id);
        const localDeletions = getProjectDeletions();
        const allDeletions = [...cloud.deletions, ...localDeletions];
        const mergedProjects = mergeProjects(localProjects, cloud.projects, allDeletions);
        const activeProjectId = projectStore.get().activeProjectId;

        if (mergedProjects.length > 0) {
          await projectStore.replaceWorkspaceProjects(mergedProjects, activeProjectId);
          await uploadCloudDeletions(localDeletions);
          clearProjectDeletions(localDeletions.map(({ id }) => id));
          await uploadCloudProjects(session.user.id, mergedProjects);
        }
        cloudSyncStore.set({ status: "synced", syncedAt: Date.now() });
      } catch (reason) {
        activeUserId = null;
        cloudSyncStore.set(
          navigator.onLine
            ? { status: "error", message: syncErrorMessage(reason) }
            : { status: "offline" },
        );
      } finally {
        syncing = false;
      }
    }

    function handleSessionChange() {
      if (sessionStore.get().status !== "authenticated") {
        activeUserId = null;
        upload.cancel();
        cloudSyncStore.set({ status: "local" });
      }
      void synchronize();
    }

    function handleProjectChange() {
      void synchronize();
      if (activeUserId) upload();
    }

    const unsubscribeSession = sessionStore.subscribe(handleSessionChange);
    const unsubscribeProjects = projectStore.subscribe(handleProjectChange);
    function handleOffline() {
      if (sessionStore.get().status === "authenticated") {
        cloudSyncStore.set({ status: "offline" });
      }
    }
    function handleOnline() {
      activeUserId = null;
      void synchronize();
    }
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    void synchronize();

    return () => {
      disposed = true;
      upload.cancel();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      unsubscribeSession();
      unsubscribeProjects();
    };
  }, []);
}

