import { ENV } from "@/shared/config";
import { getSupabaseClient } from "@/shared/api";
import type { ProfileState, UserProfile } from "./types";

type Listener = () => void;

let state: ProfileState = { status: "idle", profile: null, message: null };
let requestedUserId: string | null = null;
const listeners = new Set<Listener>();

function notify() {
  listeners.forEach((listener) => listener());
}

function setState(next: ProfileState) {
  state = next;
  notify();
}

function mapProfile(row: {
  avatar_path: string | null;
  created_at: string;
  display_name: string | null;
  id: string;
  updated_at: string;
}): UserProfile {
  return {
    avatarPath: row.avatar_path,
    createdAt: row.created_at,
    displayName: row.display_name,
    id: row.id,
    updatedAt: row.updated_at,
  };
}

export const profileStore = {
  get() {
    return state;
  },

  async load(userId: string, force = false) {
    if (!force && requestedUserId === userId && state.status !== "error") return;
    requestedUserId = userId;
    setState({ status: "loading", profile: null, message: null });

    const supabase = await getSupabaseClient();
    if (!supabase) {
      setState({ status: "error", profile: null, message: "Supabase не настроен." });
      return;
    }

    const { data, error } = await supabase
      .from("profiles")
      .select("id, display_name, avatar_path, created_at, updated_at")
      .eq("id", userId)
      .single();

    if (error) {
      setState({ status: "error", profile: null, message: "Не удалось загрузить профиль." });
      return;
    }
    setState({ status: "success", profile: mapProfile(data), message: null });
  },

  async updateDisplayName(userId: string, displayName: string) {
    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error("Supabase не настроен.");

    const { data, error } = await supabase
      .from("profiles")
      .update({ display_name: displayName.trim() })
      .eq("id", userId)
      .select("id, display_name, avatar_path, created_at, updated_at")
      .single();
    if (error) throw new Error("Не удалось сохранить имя профиля.");
    setState({ status: "success", profile: mapProfile(data), message: null });
  },

  async uploadAvatar(userId: string, file: File) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.type)) {
      throw new Error("Выберите аватар в формате PNG, JPG или WebP.");
    }
    if (file.size > 5 * 1024 * 1024) {
      throw new Error("Размер аватара не должен превышать 5 МБ.");
    }

    const supabase = await getSupabaseClient();
    if (!supabase) throw new Error("Supabase не настроен.");
    const avatarPath = `${userId}/avatar`;
    const { error: uploadError } = await supabase.storage
      .from("avatars")
      .upload(avatarPath, file, { contentType: file.type, upsert: true });
    if (uploadError) {
      throw new Error("Не удалось загрузить аватар. Проверьте Storage migration.");
    }

    const { data, error } = await supabase
      .from("profiles")
      .update({ avatar_path: avatarPath })
      .eq("id", userId)
      .select("id, display_name, avatar_path, created_at, updated_at")
      .single();
    if (error) throw new Error("Аватар загружен, но профиль не обновлён.");
    setState({ status: "success", profile: mapProfile(data), message: null });
  },

  clear() {
    requestedUserId = null;
    setState({ status: "idle", profile: null, message: null });
  },

  subscribe(listener: Listener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};

export function getProfileAvatarUrl(profile: UserProfile | null) {
  if (!profile?.avatarPath || !ENV.supabaseUrl) return null;
  const path = profile.avatarPath.split("/").map(encodeURIComponent).join("/");
  return `${ENV.supabaseUrl}/storage/v1/object/public/avatars/${path}?v=${encodeURIComponent(profile.updatedAt)}`;
}
