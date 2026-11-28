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

    const upload = debounce(async () => {
      const session = sessionStore.get();
      if (disposed || session.status !== "authenticated" || syncing) return;

      try {
        const deletions = getProjectDeletions();
        await uploadCloudDeletions(deletions);
        clearProjectDeletions(deletions.map(({ id }) => id));
        await uploadCloudProjects(session.user.id, await projectStore.getWorkspaceProjects());
      } catch {
        // IndexedDB remains the durable fallback. A later local change retries the upload.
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
      } catch {
        activeUserId = null;
      } finally {
        syncing = false;
      }
    }

    function handleSessionChange() {
      if (sessionStore.get().status !== "authenticated") {
        activeUserId = null;
        upload.cancel();
      }
      void synchronize();
    }

    function handleProjectChange() {
      void synchronize();
      if (activeUserId) upload();
    }

    const unsubscribeSession = sessionStore.subscribe(handleSessionChange);
    const unsubscribeProjects = projectStore.subscribe(handleProjectChange);
    void synchronize();

    return () => {
      disposed = true;
      upload.cancel();
      unsubscribeSession();
      unsubscribeProjects();
    };
  }, []);
}

