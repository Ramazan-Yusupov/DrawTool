import { describe, expect, it } from "vitest";
import {
  MAX_IMAGE_FILE_SIZE,
  validateImageFile,
} from "./createImageFile";

function file(type: string, size: number) {
  return { size, type } as File;
}

describe("validateImageFile", () => {
  it.each(["image/png", "image/jpeg", "image/webp", "image/gif"])(
    "accepts %s",
    (type) => {
      expect(() => validateImageFile(file(type, 1024))).not.toThrow();
    },
  );

  it("rejects SVG until sanitization is implemented", () => {
    expect(() => validateImageFile(file("image/svg+xml", 1024))).toThrow(
      "Поддерживаются изображения PNG, JPG, WebP и GIF.",
    );
  });

  it("rejects an oversized image", () => {
    expect(() =>
      validateImageFile(file("image/png", MAX_IMAGE_FILE_SIZE + 1)),
    ).toThrow("Размер изображения не должен превышать 10 МБ.");
  });
});
