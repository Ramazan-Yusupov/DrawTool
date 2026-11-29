import { useEffect } from "react";
import { BrowserRouter, Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { BoardPage } from "@/pages/board";
import { AuthConfirmPage, AuthPage } from "@/pages/auth";
import { ProfilePage } from "@/pages/profile";
import { ROUTE_PATHS } from "./routePaths";

function AuthErrorRedirect() {
  const navigate = useNavigate();

  useEffect(() => {
    const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
    const errorCode = params.get("error_code");
    if (!errorCode) return;
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    navigate(
      errorCode === "otp_expired"
        ? `${ROUTE_PATHS.forgotPassword}?reason=otp_expired`
        : ROUTE_PATHS.login,
      { replace: true },
    );
  }, [navigate]);

  return null;
}

/** Keeps the board public while auth routes render as modal overlays above it. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <AuthErrorRedirect />
      <Routes>
        <Route path={ROUTE_PATHS.board} element={<BoardPage />}>
          <Route path={ROUTE_PATHS.login} element={<AuthPage mode="login" />} />
          <Route path={ROUTE_PATHS.register} element={<AuthPage mode="register" />} />
          <Route path={ROUTE_PATHS.forgotPassword} element={<AuthPage mode="forgot" />} />
          <Route path={ROUTE_PATHS.resetPassword} element={<AuthPage mode="reset" />} />
          <Route path={ROUTE_PATHS.confirmAuth} element={<AuthConfirmPage />} />
        </Route>
        <Route path={ROUTE_PATHS.profile} element={<ProfilePage />} />
        <Route path="*" element={<Navigate replace to={ROUTE_PATHS.board} />} />
      </Routes>
    </BrowserRouter>
  );
}
