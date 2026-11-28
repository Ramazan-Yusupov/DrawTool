import type { Session } from "@supabase/supabase-js";
import { getSupabaseClient, isSupabaseConfigured } from "@/shared/api";
import type { SessionState } from "./types";

type SessionListener = () => void;

let state: SessionState = isSupabaseConfigured
  ? { status: "loading", session: null, user: null }
  : { status: "unconfigured", session: null, user: null };
let isInitialized = false;
const listeners = new Set<SessionListener>();

function notifyListeners() {
  listeners.forEach((listener) => listener());
}

function stateFromSession(session: Session | null): SessionState {
  return session
    ? { status: "authenticated", session, user: session.user }
    : { status: "anonymous", session: null, user: null };
}

function setState(nextState: SessionState) {
  state = nextState;
  notifyListeners();
}

export const sessionStore = {
  get() {
    return state;
  },

  initialize() {
    if (!isSupabaseConfigured || isInitialized) return () => undefined;
    isInitialized = true;
    let isDisposed = false;
    let unsubscribe: (() => void) | undefined;

    void getSupabaseClient()
      .then((supabase) => {
        if (!supabase || isDisposed) return;

        const { data } = supabase.auth.onAuthStateChange((_event, session) => {
          setState(stateFromSession(session));
        });
        unsubscribe = () => data.subscription.unsubscribe();
      })
      .catch((reason: unknown) => {
        if (isDisposed) return;
        setState({
          status: "error",
          message:
            reason instanceof Error
              ? reason.message
              : "Не удалось инициализировать авторизацию.",
          session: null,
          user: null,
        });
      });

    return () => {
      isDisposed = true;
      unsubscribe?.();
      isInitialized = false;
    };
  },

  subscribe(listener: SessionListener) {
    listeners.add(listener);
    return () => listeners.delete(listener);
  },
};
