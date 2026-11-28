import { updateElement } from "@/entities/element";
import { historyStore } from "@/entities/history";
import { sceneStore } from "@/entities/scene";
import { normalizeExternalUrl } from "@/shared/lib";

export function setElementLink(elementId: string, value: string) {
  const link = normalizeExternalUrl(value);
  const current = sceneStore.get().elements.find((element) => element.id === elementId);
  if (!current || current.link === link) return false;
  historyStore.begin();
  sceneStore.updateById(elementId, (element) => updateElement(element, { link }));
  return historyStore.commit();
}
