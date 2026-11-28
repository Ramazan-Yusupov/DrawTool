import { getSceneValidationIssues } from "@/entities/scene";
import type { DrawToolProject } from "@/features/projects";
import type { ProjectDeletion } from "@/features/projects";
import { getSupabaseClient } from "@/shared/api";
import type { Json } from "@/shared/api/supabase/database.types";

const MAX_NAME_LENGTH = 200;
const UPLOAD_BATCH_SIZE = 5;

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function parseProjectPayload(value: unknown): DrawToolProject | null {
  if (
    !isRecord(value) ||
    typeof value.id !== "string" ||
    value.id.length === 0 ||
    value.id.length > 200 ||
    typeof value.name !== "string" ||
    typeof value.createdAt !== "number" ||
    !Number.isFinite(value.createdAt) ||
    typeof value.updatedAt !== "number" ||
    !Number.isFinite(value.updatedAt) ||
    !isRecord(value.viewport)
  ) {
    return null;
  }

  const scene = {
    format: "drawtool-scene",
    version: 1,
    activeLayerId: value.activeLayerId,
    elements: value.elements,
    layers: value.layers,
  };
  if (getSceneValidationIssues(scene).length > 0) return null;

  const viewport = value.viewport;
  if (
    typeof viewport.x !== "number" ||
    !Number.isFinite(viewport.x) ||
    typeof viewport.y !== "number" ||
    !Number.isFinite(viewport.y) ||
    typeof viewport.zoom !== "number" ||
    !Number.isFinite(viewport.zoom) ||
    viewport.zoom <= 0
  ) {
    return null;
  }

  return value as DrawToolProject;
}

export async function loadCloudProjects(userId: string) {
  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase не настроен.");

  const { data, error } = await supabase
    .from("projects")
    .select("id,payload,deleted_at")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) throw new Error(`Не удалось загрузить облачные проекты: ${error.message}`);

  const projects = data.flatMap(({ payload, deleted_at: deletedAt }) => {
    if (deletedAt !== null || payload === null) return [];
    const project = parseProjectPayload(payload);
    return project ? [project] : [];
  });
  const deletions = data.flatMap(({ id, deleted_at: deletedAt }) =>
    deletedAt === null ? [] : [{ id, deletedAt }],
  );

  return { deletions, projects };
}

export async function uploadCloudProjects(userId: string, projects: DrawToolProject[]) {
  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase не настроен.");

  for (let index = 0; index < projects.length; index += UPLOAD_BATCH_SIZE) {
    const rows = projects.slice(index, index + UPLOAD_BATCH_SIZE).map((project) => ({
      user_id: userId,
      id: project.id,
      name: (project.name.trim() || "Новый проект").slice(0, MAX_NAME_LENGTH),
      created_at: project.createdAt,
      updated_at: project.updatedAt,
      payload: project as unknown as Json,
      deleted_at: null,
      synced_at: new Date().toISOString(),
    }));
    const { error } = await supabase
      .from("projects")
      .upsert(rows, { onConflict: "user_id,id" });
    if (error) throw new Error(`Не удалось сохранить проекты в облаке: ${error.message}`);
  }
}

export async function uploadCloudDeletions(deletions: ProjectDeletion[]) {
  if (deletions.length === 0) return;
  const supabase = await getSupabaseClient();
  if (!supabase) throw new Error("Supabase не настроен.");

  const rows = deletions.map(({ id, deletedAt }) => ({
    id,
    deleted_at: deletedAt,
  }));
  const { error } = await supabase.rpc("apply_project_deletions", {
    deletions: rows,
  });
  if (error) throw new Error(`Не удалось синхронизировать удаления: ${error.message}`);
}

