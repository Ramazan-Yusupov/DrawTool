import { useEffect } from "react";
import { sessionStore } from "@/entities/session";
import {
  clearProjectDeletions,
  getProjectDeletions,
  MAX_PROJECTS,
  projectStore,
} from "@/features/projects";
import type { DrawToolProject } from "@/features/projects";
import { getSupabaseClient } from "@/shared/api";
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
    let initializedUserId: string | null = null;
    let realtimeUserId: string | null = null;
    let removeRealtimeChannel: (() => void) | null = null;
    let syncing = false;
    let uploading = false;
    let pendingPull = false;

    function workspaceChanged(left: DrawToolProject[], right: DrawToolProject[]) {
      if (left.length !== right.length) return true;
      const rightById = new Map(right.map((project) => [project.id, project.updatedAt]));
      return left.some((project) => rightById.get(project.id) !== project.updatedAt);
    }

    async function pullCloudChanges(uploadMerged: boolean) {
      const session = sessionStore.get();
      if (
        disposed ||
        session.status !== "authenticated" ||
        !projectStore.get().isReady
      ) {
        return;
      }
      if (syncing || uploading) {
        pendingPull = true;
        return;
      }

      syncing = true;
      cloudSyncStore.set({ status: "syncing" });
      try {
        const localProjects = uploadMerged
          ? await projectStore.getWorkspaceProjects()
          : await projectStore.getStoredWorkspaceProjects();
        const cloud = await loadCloudProjects(session.user.id);
        const localDeletions = getProjectDeletions();
        const mergedProjects = mergeProjects(
          localProjects,
          cloud.projects,
          [...cloud.deletions, ...localDeletions],
        );

        if (mergedProjects.length > 0 && workspaceChanged(localProjects, mergedProjects)) {
          await projectStore.replaceWorkspaceProjects(
            mergedProjects,
            projectStore.get().activeProjectId,
          );
        }

        if (uploadMerged && mergedProjects.length > 0) {
          await uploadCloudDeletions(localDeletions);
          clearProjectDeletions(localDeletions.map(({ id }) => id));
          await uploadCloudProjects(mergedProjects);
        }
        cloudSyncStore.set({ status: "synced", syncedAt: Date.now() });
      } catch (reason) {
        if (uploadMerged) initializedUserId = null;
        cloudSyncStore.set(
          navigator.onLine
            ? { status: "error", message: syncErrorMessage(reason) }
            : { status: "offline" },
        );
      } finally {
        syncing = false;
        if (pendingPull && !disposed) {
          pendingPull = false;
          void pullCloudChanges(false);
        }
      }
    }

    async function ensureRealtimeSubscription() {
      const session = sessionStore.get();
      if (
        disposed ||
        session.status !== "authenticated" ||
        realtimeUserId === session.user.id
      ) {
        return;
      }

      removeRealtimeChannel?.();
      removeRealtimeChannel = null;
      realtimeUserId = session.user.id;
      const userId = session.user.id;
      const supabase = await getSupabaseClient();
      if (!supabase || disposed || sessionStore.get().user?.id !== userId) return;

      const channel = supabase
        .channel(`projects:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "projects",
            filter: `user_id=eq.${userId}`,
          },
          () => void pullCloudChanges(false),
        )
        .subscribe();

      removeRealtimeChannel = () => {
        void supabase.removeChannel(channel);
      };
    }

    function initializeForSession() {
      const session = sessionStore.get();
      if (
        session.status !== "authenticated" ||
        !projectStore.get().isReady ||
        initializedUserId === session.user.id
      ) {
        return;
      }
      initializedUserId = session.user.id;
      void ensureRealtimeSubscription();
      void pullCloudChanges(true);
    }

    const upload = debounce(async () => {
      const session = sessionStore.get();
      if (disposed || session.status !== "authenticated" || syncing || uploading) return;

      uploading = true;
      cloudSyncStore.set({ status: "syncing" });
      try {
        const deletions = getProjectDeletions();
        await uploadCloudDeletions(deletions);
        clearProjectDeletions(deletions.map(({ id }) => id));
        await uploadCloudProjects(await projectStore.getWorkspaceProjects());
        cloudSyncStore.set({ status: "synced", syncedAt: Date.now() });
      } catch (reason) {
        cloudSyncStore.set(
          navigator.onLine
            ? { status: "error", message: syncErrorMessage(reason) }
            : { status: "offline" },
        );
      } finally {
        uploading = false;
        if (pendingPull && !disposed) {
          pendingPull = false;
          void pullCloudChanges(false);
        }
      }
    }, 1_200);

    function handleSessionChange() {
      if (sessionStore.get().status !== "authenticated") {
        initializedUserId = null;
        realtimeUserId = null;
        removeRealtimeChannel?.();
        removeRealtimeChannel = null;
        upload.cancel();
        cloudSyncStore.set({ status: "local" });
      }
      initializeForSession();
    }

    function handleProjectChange() {
      initializeForSession();
      if (initializedUserId) upload();
    }

    const unsubscribeSession = sessionStore.subscribe(handleSessionChange);
    const unsubscribeProjects = projectStore.subscribe(handleProjectChange);
    function handleOffline() {
      if (sessionStore.get().status === "authenticated") {
        cloudSyncStore.set({ status: "offline" });
      }
    }
    function handleOnline() {
      void ensureRealtimeSubscription();
      void pullCloudChanges(false);
    }
    function handleVisibilityChange() {
      if (document.visibilityState === "visible") void pullCloudChanges(false);
    }
    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    const pollingId = window.setInterval(() => void pullCloudChanges(false), 30_000);
    initializeForSession();

    return () => {
      disposed = true;
      upload.cancel();
      window.clearInterval(pollingId);
      removeRealtimeChannel?.();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unsubscribeSession();
      unsubscribeProjects();
    };
  }, []);
}

