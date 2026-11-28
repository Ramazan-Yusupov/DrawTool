import { deserializeSceneState } from "@/entities/scene";

const MAX_SCENE_FILE_SIZE = 25 * 1024 * 1024;

/** Reads and validates a .json DrawTool scene before it touches the active board. */
export async function parseSceneFile(file: File) {
  if (!file.name.toLowerCase().endsWith(".json") && file.type !== "application/json") {
    throw new Error("Выберите JSON-файл сцены DrawTool.");
  }
  if (file.size > MAX_SCENE_FILE_SIZE) {
    throw new Error("Размер файла сцены не должен превышать 25 МБ.");
  }

  return deserializeSceneState(await file.text());
}
