import { createImage } from "@/entities/element";
import type { ImageElement } from "@/entities/element";
import {
  ALLOWED_IMAGE_TYPES,
  createImageFile,
  imageFileStore,
  validateImageFile,
} from "@/entities/image-file";
import { historyStore } from "@/entities/history";
import { findContainingFrame, sceneStore } from "@/entities/scene";
import { selectionStore } from "@/entities/selection";
import type { Point } from "@/shared/types";

const MAX_INSERTED_IMAGE_DIMENSION = 720;
const IMAGE_STACK_OFFSET = 28;
const MAX_IMAGE_FILES_PER_INSERT = 10;

type ImagePlacement = {
  height: number;
  width: number;
  x: number;
  y: number;
};

function getImagePlacement(
  intrinsicWidth: number,
  intrinsicHeight: number,
  anchor: Point,
  index: number,
): ImagePlacement {
  const largestDimension = Math.max(intrinsicWidth, intrinsicHeight, 1);
  const scale = Math.min(1, MAX_INSERTED_IMAGE_DIMENSION / largestDimension);
  const width = Math.max(8, Math.round(intrinsicWidth * scale));
  const height = Math.max(8, Math.round(intrinsicHeight * scale));
  const offset = index * IMAGE_STACK_OFFSET;

  return {
    width,
    height,
    x: Math.round(anchor.x - width / 2 + offset),
    y: Math.round(anchor.y - height / 2 + offset),
  };
}

/** Returns image files only, so drag-and-drop and clipboard handlers share one filter. */
export function getSupportedImageFiles(files: Iterable<File>) {
  return [...files].filter((file) =>
    ALLOWED_IMAGE_TYPES.includes(file.type as (typeof ALLOWED_IMAGE_TYPES)[number]),
  );
}

/** Adds local images as portable scene elements in one undoable history entry. */
export async function addImageFiles(files: Iterable<File>, anchor: Point) {
  const selectedFiles = [...files];

  if (selectedFiles.length > MAX_IMAGE_FILES_PER_INSERT) {
    throw new Error(`За один раз можно добавить не больше ${MAX_IMAGE_FILES_PER_INSERT} изображений.`);
  }

  selectedFiles.forEach(validateImageFile);
  const supportedFiles = getSupportedImageFiles(selectedFiles);

  if (supportedFiles.length === 0) {
    throw new Error("Выберите изображение в формате PNG, JPG, WebP или GIF.");
  }

  const imageFiles = await Promise.all(supportedFiles.map(createImageFile));
  const existingElements = sceneStore.get().elements;

  const elements = imageFiles.map((file, index) => {
    const placement = getImagePlacement(file.width, file.height, anchor, index);
    const image = createImage({
      ...placement,
      fileId: file.id,
      src: file.url,
      name: file.name,
      mimeType: file.mimeType,
      originalWidth: file.width,
      originalHeight: file.height,
    });
    const parent = findContainingFrame(image, existingElements);

    return parent ? { ...image, parentId: parent.id } : image;
  });

  imageFiles.forEach((file) => imageFileStore.add(file));

  historyStore.begin();
  sceneStore.setElements([...existingElements, ...elements]);
  selectionStore.setElementIds(elements.map((element) => element.id));
  historyStore.commit();

  return elements satisfies ImageElement[];
}
