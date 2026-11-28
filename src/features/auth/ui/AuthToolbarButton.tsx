import { LogIn } from "lucide-react";
import { Link } from "react-router-dom";
import { getProfileAvatarUrl, ProfileAvatar, useProfile } from "@/entities/profile";
import { useSession } from "@/entities/session";

export function AuthToolbarButton() {
  const session = useSession();
  const userId = session.status === "authenticated" ? session.user.id : null;
  const profileState = useProfile(userId);

  if (session.status === "authenticated") {
    const profile = profileState.status === "success" ? profileState.profile : null;
    const displayName =
      profile?.displayName ??
      (typeof session.user.user_metadata.display_name === "string"
        ? session.user.user_metadata.display_name
        : session.user.email);

    return (
      <Link
        aria-label="Открыть профиль"
        className="flex h-9 items-center gap-2 rounded-xl px-2 text-sm text-text transition-colors hover:bg-control/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/70"
        title="Открыть профиль"
        to="/profile"
      >
        <ProfileAvatar avatarUrl={getProfileAvatarUrl(profile)} className="size-7 text-xs" displayName={displayName} />
        <span className="max-w-28 truncate">{displayName || "Профиль"}</span>
      </Link>
    );
  }

  return (
    <Link
      aria-label="Войти или создать аккаунт"
      className="flex h-9 items-center gap-2 rounded-xl px-3 text-sm font-semibold text-red-400 transition-colors hover:bg-red-500/12 hover:text-red-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-400/70"
      title="Войти или создать аккаунт"
      to="/login"
    >
      <LogIn aria-hidden className="text-red-400" size={18} />
      <span>Войти</span>
    </Link>
  );
}
