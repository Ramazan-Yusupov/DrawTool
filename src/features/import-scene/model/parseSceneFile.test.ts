import { describe, expect, it } from "vitest";
import { parseSceneFile } from "./parseSceneFile";

function file(overrides: Partial<File>) {
  return {
    name: "scene.json",
    size: 1024,
    text: async () => "{}",
    type: "application/json",
    ...overrides,
  } as File;
}

describe("parseSceneFile", () => {
  it("rejects unsupported file types", async () => {
    await expect(
      parseSceneFile(file({ name: "scene.txt", type: "text/plain" })),
    ).rejects.toThrow("Выберите JSON-файл сцены DrawTool.");
  });

  it("rejects a scene larger than 25 MB before reading it", async () => {
    let wasRead = false;
    const oversizedFile = file({
      size: 25 * 1024 * 1024 + 1,
      text: async () => {
        wasRead = true;
        return "{}";
      },
    });

    await expect(parseSceneFile(oversizedFile)).rejects.toThrow(
      "Размер файла сцены не должен превышать 25 МБ.",
    );
    expect(wasRead).toBe(false);
  });
});
