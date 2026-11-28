import { UserRound } from "lucide-react";
import { cn } from "@/shared/lib";

type ProfileAvatarProps = {
  avatarUrl?: string | null;
  className?: string;
  displayName?: string | null;
};

export function ProfileAvatar({ avatarUrl, className, displayName }: ProfileAvatarProps) {
  const initial = displayName?.trim().charAt(0).toLocaleUpperCase("ru-RU");

  return (
    <span className={cn("grid shrink-0 place-items-center overflow-hidden rounded-full bg-accent font-semibold text-canvas", className)}>
      {avatarUrl ? (
        <img alt="Аватар профиля" className="size-full object-cover" src={avatarUrl} />
      ) : initial ? (
        initial
      ) : (
        <UserRound aria-hidden className="size-1/2" />
      )}
    </span>
  );
}
