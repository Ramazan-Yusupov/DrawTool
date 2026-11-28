import { useEffect } from "react";
import { useAutoSave, useRestoreScene } from "@/features/save-scene";
import { useCloudProjectSync } from "@/features/cloud-projects";
import { useWorkspaceAutoSave } from "@/features/workspace-backup";
import { preventBrowserZoom } from "@/shared/lib";
import { useBoardShortcuts } from "./useBoardShortcuts";

export function useBoardLifecycle() {
  useRestoreScene();
  useAutoSave();
  useCloudProjectSync();
  useWorkspaceAutoSave();
  useBoardShortcuts();

  useEffect(() => preventBrowserZoom(), []);
}
