import type { Session, User } from "@supabase/supabase-js";

export type SessionState =
  | { status: "unconfigured"; session: null; user: null }
  | { status: "loading"; session: null; user: null }
  | { status: "anonymous"; session: null; user: null }
  | { status: "authenticated"; session: Session; user: User }
  | { status: "error"; message: string; session: null; user: null };
