import { describe, expect, it } from "vitest";
import { getSceneValidationIssues, validateScene } from "./validateScene";

const style = {
  backgroundColor: "#fff",
  cornerStyle: "sharp",
  fillStyle: "solid",
  opacity: 1,
  strokeColor: "#000",
  strokeStyle: "solid",
  strokeWidth: 1,
};

function rectangle(id: string, parentId?: string) {
  return {
    angle: 0,
    createdAt: 1,
    height: 100,
    id,
    parentId,
    style,
    type: "rectangle",
    updatedAt: 1,
    width: 100,
    x: 0,
    y: 0,
  };
}

function scene(elements: unknown[]) {
  return {
    elements,
    format: "drawtool-scene",
    savedAt: new Date(0).toISOString(),
    version: 1,
  };
}

describe("validateScene", () => {
  it("accepts a valid scene", () => {
    expect(validateScene(scene([rectangle("element-1")]))).toBe(true);
  });

  it("rejects duplicate element IDs", () => {
    const issues = getSceneValidationIssues(
      scene([rectangle("duplicate"), rectangle("duplicate")]),
    );

    expect(issues).toContain("elements[1].id дублируется.");
  });

  it("rejects cyclic parent relations", () => {
    const issues = getSceneValidationIssues(
      scene([rectangle("first", "second"), rectangle("second", "first")]),
    );

    expect(issues.some((issue) => issue.includes("parentId образует цикл"))).toBe(true);
  });

  it("rejects unsafe imported links", () => {
    const issues = getSceneValidationIssues(
      scene([{ ...rectangle("linked"), link: "javascript:alert(1)" }]),
    );

    expect(issues).toContain(
      "elements[0].link должен быть безопасной HTTP(S)-ссылкой.",
    );
  });

  it("rejects a table with a mismatched cell count", () => {
    const issues = getSceneValidationIssues(
      scene([
        {
          ...rectangle("table"),
          cells: ["one"],
          columns: 2,
          fontSize: 14,
          rows: 2,
          type: "table",
        },
      ]),
    );

    expect(issues).toContain(
      "elements[0].cells не соответствует количеству строк и столбцов.",
    );
  });
});
