import { readLocalStorage, writeLocalStorage } from "@/shared/lib/storage/localStorage";

export type ProjectDeletion = {
  deletedAt: number;
  id: string;
};

const PROJECT_DELETIONS_KEY = "drawtool:project-deletions:v1";

function isDeletion(value: unknown): value is ProjectDeletion {
  return value !== null &&
    typeof value === "object" &&
    "id" in value &&
    typeof value.id === "string" &&
    value.id.length > 0 &&
    value.id.length <= 200 &&
    "deletedAt" in value &&
    typeof value.deletedAt === "number" &&
    Number.isFinite(value.deletedAt);
}

export function getProjectDeletions() {
  const stored = readLocalStorage<unknown>(PROJECT_DELETIONS_KEY);
  return Array.isArray(stored) ? stored.filter(isDeletion) : [];
}

export function recordProjectDeletion(id: string, deletedAt = Date.now()) {
  const deletions = getProjectDeletions().filter((deletion) => deletion.id !== id);
  deletions.push({ id, deletedAt });
  writeLocalStorage(PROJECT_DELETIONS_KEY, deletions);
}

export function clearProjectDeletions(ids: string[]) {
  const clearedIds = new Set(ids);
  writeLocalStorage(
    PROJECT_DELETIONS_KEY,
    getProjectDeletions().filter((deletion) => !clearedIds.has(deletion.id)),
  );
}

