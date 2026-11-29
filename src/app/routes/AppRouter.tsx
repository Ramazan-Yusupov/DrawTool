import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { BoardPage } from "@/pages/board";
import { AuthPage } from "@/pages/auth";
import { ProfilePage } from "@/pages/profile";
import { ROUTE_PATHS } from "./routePaths";

/** Keeps the board public while auth routes render as modal overlays above it. */
export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path={ROUTE_PATHS.board} element={<BoardPage />}>
          <Route path={ROUTE_PATHS.login} element={<AuthPage mode="login" />} />
          <Route path={ROUTE_PATHS.register} element={<AuthPage mode="register" />} />
          <Route path={ROUTE_PATHS.forgotPassword} element={<AuthPage mode="forgot" />} />
          <Route path={ROUTE_PATHS.resetPassword} element={<AuthPage mode="reset" />} />
        </Route>
        <Route path={ROUTE_PATHS.profile} element={<ProfilePage />} />
        <Route path="*" element={<Navigate replace to={ROUTE_PATHS.board} />} />
      </Routes>
    </BrowserRouter>
  );
}
