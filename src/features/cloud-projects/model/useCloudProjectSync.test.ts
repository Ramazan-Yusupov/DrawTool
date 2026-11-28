import { describe, expect, it } from "vitest";
import type { DrawToolProject } from "@/features/projects";
import { mergeProjects } from "./useCloudProjectSync";

function project(id: string, updatedAt: number): DrawToolProject {
  return {
    id,
    name: id,
    createdAt: 1,
    updatedAt,
    elements: [],
    viewport: { x: 0, y: 0, zoom: 1 },
  };
}

describe("mergeProjects", () => {
  it("keeps unique projects from the browser and cloud", () => {
    expect(mergeProjects([project("local", 2)], [project("cloud", 1)]).map(({ id }) => id))
      .toEqual(["local", "cloud"]);
  });

  it("keeps the newest version when project ids match", () => {
    const merged = mergeProjects([project("shared", 2)], [project("shared", 3)]);
    expect(merged).toHaveLength(1);
    expect(merged[0]?.updatedAt).toBe(3);
  });

  it("removes a project only when its tombstone is newer", () => {
    expect(mergeProjects([project("old", 2)], [], [{ id: "old", deletedAt: 3 }])).toEqual([]);
    expect(mergeProjects([project("restored", 4)], [], [{ id: "restored", deletedAt: 3 }]))
      .toHaveLength(1);
  });
});
