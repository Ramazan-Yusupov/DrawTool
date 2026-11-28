import { createId } from "@/shared/lib";
import { loadImage } from "../lib/loadImage";
import { readFileAsDataUrl } from "../lib/readFileAsDataUrl";
import type { ImageFile } from "./types";

export const ALLOWED_IMAGE_TYPES = [
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
] as const;
export const MAX_IMAGE_FILE_SIZE = 10 * 1024 * 1024;

export function validateImageFile(file: File) {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number])) {
    throw new Error("Поддерживаются изображения PNG, JPG, WebP и GIF.");
  }

  if (file.size > MAX_IMAGE_FILE_SIZE) {
    throw new Error("Размер изображения не должен превышать 10 МБ.");
  }
}

/** Converts a browser File into portable board image metadata. */
export async function createImageFile(file: File): Promise<ImageFile> {
  validateImageFile(file);

  const url = await readFileAsDataUrl(file);
  const image = await loadImage(url);

  return {
    id: createId("image"),
    name: file.name || "image",
    mimeType: file.type,
    url,
    image,
    createdAt: Date.now(),
    width: image.naturalWidth,
    height: image.naturalHeight,
  };
}
