import { ArrowLeft, Camera, LogOut, Save } from "lucide-react";
import { useRef, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { getProfileAvatarUrl, ProfileAvatar, profileStore, useProfile } from "@/entities/profile";
import { useSession } from "@/entities/session";
import { authActions } from "@/features/auth";
import { Button } from "@/shared/ui";

export function ProfilePage() {
  const session = useSession();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const userId = session.status === "authenticated" ? session.user.id : null;
  const profileState = useProfile(userId);
  const profile = profileState.status === "success" ? profileState.profile : null;
  const [nameDraft, setNameDraft] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  if (session.status === "loading") {
    return <main className="grid min-h-dvh place-items-center bg-canvas text-text-muted">Загрузка профиля…</main>;
  }
  if (session.status !== "authenticated") {
    return <Navigate replace to="/login" />;
  }

  const user = session.user;
  const fallbackName =
    typeof user.user_metadata.display_name === "string"
      ? user.user_metadata.display_name
      : user.email;
  const displayName = nameDraft ?? profile?.displayName ?? fallbackName ?? "";

  async function saveName() {
    if (!displayName.trim()) {
      setError("Имя профиля не может быть пустым.");
      return;
    }
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      await profileStore.updateDisplayName(user.id, displayName);
      setNameDraft(null);
      setMessage("Профиль сохранён.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось сохранить профиль.");
    } finally {
      setIsSaving(false);
    }
  }

  async function uploadAvatar(file: File | undefined) {
    if (!file) return;
    setError(null);
    setMessage(null);
    setIsSaving(true);
    try {
      await profileStore.uploadAvatar(user.id, file);
      setMessage("Аватар обновлён.");
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось обновить аватар.");
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <main className="min-h-dvh overflow-auto bg-canvas px-4 py-5 text-text sm:px-6 sm:py-8">
      <div className="mx-auto w-full max-w-3xl">
        <Link className="mb-8 inline-flex items-center gap-2 rounded-lg px-2 py-2 text-sm text-text-muted hover:bg-control hover:text-text" to="/">
          <ArrowLeft size={18} /> Назад к доске
        </Link>

        <section className="rounded-2xl border border-border bg-panel p-5 shadow-panel sm:p-8">
          <header className="mb-8">
            <h1 className="m-0 text-2xl font-semibold">Профиль</h1>
            <p className="mb-0 mt-2 text-sm text-text-muted">Управляйте именем, аватаром и данными аккаунта.</p>
          </header>

          <div className="flex flex-col gap-8 sm:flex-row sm:items-start">
            <div className="flex shrink-0 flex-col items-center gap-3">
              <ProfileAvatar avatarUrl={getProfileAvatarUrl(profile)} className="size-24 text-3xl ring-4 ring-control" displayName={profile?.displayName ?? fallbackName} />
              <Button className="flex items-center gap-2 rounded-lg border border-border bg-control px-3 py-2 text-sm hover:bg-surface-muted" disabled={isSaving} onClick={() => fileInputRef.current?.click()} type="button">
                <Camera size={16} /> Изменить аватар
              </Button>
              <input accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(event) => {
                void uploadAvatar(event.currentTarget.files?.[0]);
                event.currentTarget.value = "";
              }} ref={fileInputRef} type="file" />
              <p className="m-0 max-w-40 text-center text-xs leading-5 text-text-muted">PNG, JPG или WebP, до 5 МБ</p>
            </div>

            <div className="min-w-0 flex-1 space-y-5">
              <label className="block text-sm font-medium">
                Имя профиля
                <input className="mt-2 h-11 w-full rounded-lg border border-border bg-control px-3 text-text outline-none focus:border-accent" maxLength={100} onChange={(event) => setNameDraft(event.target.value)} value={displayName} />
              </label>
              <label className="block text-sm font-medium">
                Email
                <input className="mt-2 h-11 w-full cursor-not-allowed rounded-lg border border-border bg-control/60 px-3 text-text-muted" disabled value={user.email ?? ""} />
              </label>

              {profileState.status === "error" && <p className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300">{profileState.message}</p>}
              {error && <p aria-live="polite" className="rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert">{error}</p>}
              {message && <p aria-live="polite" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{message}</p>}

              <Button className="flex h-11 items-center justify-center gap-2 rounded-lg bg-accent px-5 font-medium text-canvas hover:brightness-110" disabled={isSaving || profileState.status !== "success"} onClick={() => void saveName()} type="button">
                <Save size={17} /> {isSaving ? "Сохранение…" : "Сохранить изменения"}
              </Button>
            </div>
          </div>

          <div className="mt-9 border-t border-border pt-6">
            <Button className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-red-400 hover:bg-red-500/10" onClick={() => {
              void authActions.signOut().then(() => navigate("/", { replace: true }));
            }} type="button">
              <LogOut size={17} /> Выйти из аккаунта
            </Button>
          </div>
        </section>
      </div>
    </main>
  );
}
