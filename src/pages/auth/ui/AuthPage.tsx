import { Eye, EyeOff, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useSession } from "@/entities/session";
import { authActions } from "@/features/auth";
import { ROUTE_PATHS } from "@/app/routes/routePaths";
import { Button } from "@/shared/ui";

type AuthPageProps = { mode: "login" | "register" };

export function AuthPage({ mode }: AuthPageProps) {
  const session = useSession();
  const navigate = useNavigate();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isRegister = mode === "register";

  useEffect(() => {
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") navigate(ROUTE_PATHS.board);
    }
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [navigate]);

  if (session.status === "authenticated") {
    return <Navigate replace to={ROUTE_PATHS.board} />;
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);

    if (!email.trim() || !email.includes("@")) {
      setError("Введите корректный email.");
      return;
    }
    if (password.length < 8) {
      setError("Пароль должен содержать не менее 8 символов.");
      return;
    }
    if (isRegister && !displayName.trim()) {
      setError("Введите имя профиля.");
      return;
    }

    setIsSubmitting(true);
    try {
      if (isRegister) {
        const data = await authActions.signUp(email, password, displayName);
        if (data.session) {
          navigate(ROUTE_PATHS.board, { replace: true });
        } else {
          setMessage("Регистрация завершена. Подтвердите email по ссылке из письма.");
        }
      } else {
        await authActions.signIn(email, password);
        navigate(ROUTE_PATHS.board, { replace: true });
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Не удалось выполнить запрос.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div aria-labelledby="auth-title" aria-modal="true" className="fixed inset-0 z-[40] flex items-center justify-center overflow-auto bg-black/70 px-4 py-8 backdrop-blur-sm" onMouseDown={(event) => {
      if (event.target === event.currentTarget) navigate(ROUTE_PATHS.board);
    }} role="dialog">
      <section className="drawtool-surface-in relative w-full max-w-md rounded-2xl border border-border bg-panel p-6 shadow-float sm:p-8">
        <Button aria-label="Закрыть окно авторизации" className="absolute right-3 top-3 grid size-9 place-items-center rounded-lg text-text-muted hover:bg-control hover:text-text" onClick={() => navigate(ROUTE_PATHS.board)} type="button">
          <X size={18} />
        </Button>
        <div className="mb-7 flex items-center gap-3">
          <img alt="" aria-hidden="true" className="size-12 rounded-xl border border-border object-cover" height="48" src="/LogoD.jpg" width="48" />
          <div>
            <p className="m-0 text-lg font-semibold text-text">DrawTool</p>
            <p className="m-0 text-xs text-text-muted">Ваше пространство для схем и идей</p>
          </div>
        </div>

        <h1 className="m-0 text-2xl font-semibold text-text" id="auth-title">
          {isRegister ? "Создать аккаунт" : "Войти в аккаунт"}
        </h1>
        <p className="mb-6 mt-2 text-sm text-text-muted">
          {isRegister ? "Создайте профиль — локальные проекты останутся на этом устройстве." : "Продолжите работу со своими проектами."}
        </p>

        <form className="space-y-4" onSubmit={handleSubmit}>
          {isRegister && (
            <label className="block text-sm text-text">
              Имя профиля
              <input autoComplete="name" className="mt-1.5 h-11 w-full rounded-lg border border-border bg-control px-3 text-text outline-none placeholder:text-text-muted focus:border-accent" maxLength={100} onChange={(event) => setDisplayName(event.target.value)} placeholder="Как к вам обращаться" value={displayName} />
            </label>
          )}
          <label className="block text-sm text-text">
            Email
            <input autoComplete="email" className="mt-1.5 h-11 w-full rounded-lg border border-border bg-control px-3 text-text outline-none placeholder:text-text-muted focus:border-accent" inputMode="email" onChange={(event) => setEmail(event.target.value)} placeholder="name@example.com" type="email" value={email} />
          </label>
          <div className="block text-sm text-text">
            <label htmlFor="auth-password">Пароль</label>
            <span className="relative mt-1.5 block">
              <input autoComplete={isRegister ? "new-password" : "current-password"} className="h-11 w-full rounded-lg border border-border bg-control px-3 pr-11 text-text outline-none placeholder:text-text-muted focus:border-accent" id="auth-password" minLength={8} onChange={(event) => setPassword(event.target.value)} placeholder="Не менее 8 символов" type={showPassword ? "text" : "password"} value={password} />
              <Button aria-label={showPassword ? "Скрыть пароль" : "Показать пароль"} className="absolute inset-y-0 right-0 grid w-11 place-items-center text-text-muted hover:text-text" onClick={() => setShowPassword((current) => !current)} type="button">
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </Button>
            </span>
          </div>

          {error && <p aria-live="polite" className="m-0 rounded-lg border border-red-500/30 bg-red-500/10 px-3 py-2 text-sm text-red-300" role="alert">{error}</p>}
          {message && <p aria-live="polite" className="m-0 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-200">{message}</p>}

          <Button className="h-11 w-full rounded-lg bg-accent px-4 font-medium text-canvas hover:brightness-110" disabled={isSubmitting || session.status === "loading"} type="submit">
            {isSubmitting ? "Подождите…" : isRegister ? "Зарегистрироваться" : "Войти"}
          </Button>
        </form>

        <p className="mb-0 mt-6 text-center text-sm text-text-muted">
          {isRegister ? "Уже есть аккаунт?" : "Нет аккаунта?"}{" "}
          <Link className="font-medium text-accent hover:underline" to={isRegister ? ROUTE_PATHS.login : ROUTE_PATHS.register}>
            {isRegister ? "Войти" : "Создать"}
          </Link>
        </p>
      </section>
    </div>
  );
}
