import { getSupabaseClient } from "@/shared/api";
import { ENV } from "@/shared/config";

type AuthErrorLike = {
  code?: string;
  message: string;
  status?: number;
};

async function requireSupabase() {
  const supabase = await getSupabaseClient();
  if (!supabase) {
    throw new Error("Supabase не настроен. Проверьте переменные окружения.");
  }
  return supabase;
}

export function authErrorMessage(error: AuthErrorLike) {
  const normalized = `${error.code ?? ""} ${error.message}`.toLowerCase();
  if (normalized.includes("invalid login credentials")) {
    return "Неверный email или пароль.";
  }
  if (normalized.includes("email not confirmed")) {
    return "Подтвердите email по ссылке из письма.";
  }
  if (normalized.includes("user already registered")) {
    return "Аккаунт с таким email уже существует.";
  }
  if (normalized.includes("rate limit") || normalized.includes("too many")) {
    return "Слишком много попыток. Попробуйте позже.";
  }
  if (normalized.includes("otp_expired") || normalized.includes("expired")) {
    return "Ссылка восстановления недействительна или уже использована. Запросите новую.";
  }
  if (
    normalized.includes("database error saving new user") ||
    normalized.includes("unexpected_failure")
  ) {
    return "Supabase не смог создать профиль пользователя. Проверьте функцию handle_new_user и журнал Auth.";
  }
  if (
    normalized.includes("error sending confirmation email") ||
    normalized.includes("email_provider") ||
    normalized.includes("smtp")
  ) {
    return "Не удалось отправить письмо подтверждения. Проверьте SMTP, адрес отправителя и подтверждение домена.";
  }
  if (normalized.includes("signup") && normalized.includes("disabled")) {
    return "Регистрация отключена в настройках Supabase Auth.";
  }
  if (normalized.includes("weak_password") || normalized.includes("password should")) {
    return "Пароль не соответствует требованиям безопасности Supabase.";
  }

  if (ENV.isDevelopment) {
    const diagnostic = error.code ?? error.status ?? "unknown";
    return `Ошибка Supabase (${diagnostic}): ${error.message}`;
  }

  return "Не удалось выполнить запрос. Проверьте соединение и повторите попытку.";
}

export const authActions = {
  async signIn(email: string, password: string) {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw new Error(authErrorMessage(error));
    return data;
  },

  async signUp(email: string, password: string, displayName: string) {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        data: { display_name: displayName.trim() },
      },
    });
    if (error) throw new Error(authErrorMessage(error));
    return data;
  },

  async requestPasswordReset(email: string) {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      { redirectTo: `${window.location.origin}/reset-password` },
    );
    if (error) throw new Error(authErrorMessage(error));
  },

  async updatePassword(password: string) {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) throw new Error(authErrorMessage(error));
  },

  async verifyRecoveryToken(tokenHash: string) {
    const supabase = await requireSupabase();
    const { data, error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type: "recovery",
    });
    if (error) throw new Error(authErrorMessage(error));
    return data;
  },

  async resendConfirmation(email: string) {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim().toLowerCase(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) throw new Error(authErrorMessage(error));
  },

  async signOut() {
    const supabase = await requireSupabase();
    const { error } = await supabase.auth.signOut();
    if (error) throw new Error(authErrorMessage(error));
  },
};
