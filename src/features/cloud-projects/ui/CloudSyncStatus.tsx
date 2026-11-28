import {
  CloudCheck,
  CloudOff,
  CloudUpload,
  HardDrive,
  LoaderCircle,
} from "lucide-react";
import { useCloudSyncState } from "../model/cloudSyncStore";

export function CloudSyncStatus() {
  const state = useCloudSyncState();

  const presentation = (() => {
    switch (state.status) {
      case "syncing":
        return {
          icon: <LoaderCircle aria-hidden className="animate-spin" size={16} />,
          label: "Синхронизация",
          className: "text-blue-300",
        };
      case "synced":
        return {
          icon: <CloudCheck aria-hidden size={16} />,
          label: "Сохранено в облаке",
          className: "text-emerald-400",
        };
      case "offline":
        return {
          icon: <CloudOff aria-hidden size={16} />,
          label: "Нет соединения — сохранено локально",
          className: "text-amber-400",
        };
      case "error":
        return {
          icon: <CloudUpload aria-hidden size={16} />,
          label: state.message,
          className: "text-red-400",
        };
      default:
        return {
          icon: <HardDrive aria-hidden size={16} />,
          label: "Локальное сохранение",
          className: "text-text-muted",
        };
    }
  })();

  return (
    <span
      aria-label={presentation.label}
      aria-live="polite"
      className={`flex h-9 items-center gap-1.5 rounded-xl px-2 text-xs ${presentation.className}`}
      role="status"
      title={presentation.label}
    >
      {presentation.icon}
      <span className="hidden whitespace-nowrap 2xl:inline">
        {state.status === "synced" ? "В облаке" : state.status === "syncing" ? "Сохранение" : state.status === "offline" ? "Офлайн" : state.status === "error" ? "Ошибка" : "Локально"}
      </span>
    </span>
  );
}

