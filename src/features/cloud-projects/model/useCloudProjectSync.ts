import { useEffect } from "react";
import { sceneStore } from "@/entities/scene";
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

const REMOTE_APPLY_IDLE_MS = 4_000;

function getRealtimeVersion(payload: unknown) {
  if (!payload || typeof payload !== "object" || !("new" in payload)) return null;
  const row = payload.new;
  if (!row || typeof row !== "object") return null;
  if (!("id" in row) || typeof row.id !== "string") return null;
  if (!("updated_at" in row) || typeof row.updated_at !== "number") return null;
  return { id: row.id, updatedAt: row.updated_at };
}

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
    let applyingCloud = false;
    let lastLocalSceneChangeAt = 0;
    let remoteApplyTimer: number | null = null;
    const outgoingVersions = new Map<string, number>();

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
      if (uploadMerged) cloudSyncStore.set({ status: "syncing" });
      try {
        let appliedChange = false;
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
          const activeProjectId = projectStore.get().activeProjectId;
          const localActive = localProjects.find(({ id }) => id === activeProjectId);
          const mergedActive = mergedProjects.find(({ id }) => id === activeProjectId);
          const activeProjectChanged = localActive?.updatedAt !== mergedActive?.updatedAt;
          const idleFor = Date.now() - lastLocalSceneChangeAt;

          if (!uploadMerged && activeProjectChanged && idleFor < REMOTE_APPLY_IDLE_MS) {
            if (remoteApplyTimer !== null) window.clearTimeout(remoteApplyTimer);
            remoteApplyTimer = window.setTimeout(() => {
              remoteApplyTimer = null;
              void pullCloudChanges(false);
            }, REMOTE_APPLY_IDLE_MS - idleFor);
            return;
          }

          cloudSyncStore.set({ status: "syncing" });
          applyingCloud = true;
          try {
            await projectStore.replaceWorkspaceProjects(
              mergedProjects,
              activeProjectId,
              {
                applyActiveProject: activeProjectChanged,
                closeSidebar: false,
                preserveSelection: true,
                suppressPersistence: true,
              },
            );
            appliedChange = true;
          } finally {
            applyingCloud = false;
          }
        }

        if (uploadMerged && mergedProjects.length > 0) {
          localDeletions.forEach(({ id, deletedAt }) => outgoingVersions.set(id, deletedAt));
          mergedProjects.forEach(({ id, updatedAt }) => outgoingVersions.set(id, updatedAt));
          await uploadCloudDeletions(localDeletions);
          clearProjectDeletions(localDeletions.map(({ id }) => id));
          await uploadCloudProjects(mergedProjects);
        }
        if (uploadMerged || appliedChange) {
          cloudSyncStore.set({ status: "synced", syncedAt: Date.now() });
        }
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
          (payload) => {
            const version = getRealtimeVersion(payload);
            if (version && outgoingVersions.get(version.id) === version.updatedAt) {
              outgoingVersions.delete(version.id);
              return;
            }
            void pullCloudChanges(false);
          },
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
        const projects = await projectStore.getWorkspaceProjects();
        deletions.forEach(({ id, deletedAt }) => outgoingVersions.set(id, deletedAt));
        projects.forEach(({ id, updatedAt }) => outgoingVersions.set(id, updatedAt));
        await uploadCloudDeletions(deletions);
        clearProjectDeletions(deletions.map(({ id }) => id));
        await uploadCloudProjects(projects);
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
    }, 2_500);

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
      if (initializedUserId && !applyingCloud) upload();
    }

    const unsubscribeSession = sessionStore.subscribe(handleSessionChange);
    const unsubscribeProjects = projectStore.subscribe(handleProjectChange);
    const unsubscribeScene = sceneStore.subscribe(() => {
      if (!applyingCloud) lastLocalSceneChangeAt = Date.now();
    });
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
    initializeForSession();

    return () => {
      disposed = true;
      upload.cancel();
      if (remoteApplyTimer !== null) window.clearTimeout(remoteApplyTimer);
      removeRealtimeChannel?.();
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      unsubscribeSession();
      unsubscribeProjects();
      unsubscribeScene();
    };
  }, []);
}

