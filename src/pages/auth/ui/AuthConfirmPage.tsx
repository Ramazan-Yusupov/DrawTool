import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { ROUTE_PATHS } from "@/app/routes/routePaths";
import { authActions } from "@/features/auth";

export function AuthConfirmPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const started = useRef(false);
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const [error, setError] = useState<string | null>(() =>
    !tokenHash || type !== "recovery"
      ? "Ссылка восстановления имеет неверный формат."
      : null,
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (!tokenHash || type !== "recovery") return;

    void authActions.verifyRecoveryToken(tokenHash)
      .then(() => navigate(ROUTE_PATHS.resetPassword, { replace: true }))
      .catch((reason: unknown) => {
        setError(
          reason instanceof Error
            ? reason.message
            : "Ссылка восстановления недействительна или устарела.",
        );
      });
  }, [navigate, tokenHash, type]);

  return (
    <div aria-live="polite" className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <section className="w-full max-w-md rounded-2xl border border-border bg-panel p-7 text-center shadow-float">
        <img alt="" aria-hidden className="mx-auto size-12 rounded-xl border border-border object-cover" src="/LogoD.jpg" />
        <h1 className="mb-2 mt-4 text-xl font-semibold text-text">
          {error ? "Не удалось открыть ссылку" : "Проверяем ссылку…"}
        </h1>
        <p className={error ? "text-sm text-red-300" : "text-sm text-text-muted"}>
          {error ?? "После проверки откроется форма нового пароля."}
        </p>
        {error && (
          <Link className="mt-4 inline-flex h-10 items-center rounded-lg bg-accent px-4 font-medium text-canvas" to={ROUTE_PATHS.forgotPassword}>
            Запросить новую ссылку
          </Link>
        )}
      </section>
    </div>
  );
}

