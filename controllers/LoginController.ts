import type { NextFunction, Request, Response } from "express";
import passport from "passport";
import {
  csrfCookieName,
  sessionCookieName,
  sessionCookieOptions,
} from "../lib/security.ts";

export const LoginPage = (req: Request, res: Response): void => {
  if (req.isAuthenticated()) {
    res.redirect(`/${req.user.username}`);
    return;
  }

  const error =
    req.query.error === "invalid"
      ? "The username or password you entered is incorrect."
      : null;

  res.render("login", { error });
};

export const attemptLogin = (
    req: Request,
    res: Response,
    next: NextFunction,
): void => {
    const authenticationCallback: passport.AuthenticateCallback = (
        error,
        user,
    ) => {
        if (error) {
            next(error);
            return;
        }

        if (!user) {
            res.redirect("/log-in?error=invalid");
            return;
        }

        req.logIn(user, (loginError) => {
            if (loginError) {
                next(loginError);
                return;
            }

            res.redirect(`/${user.username}`);
        });
    };

    passport.authenticate("local", authenticationCallback)(req, res, next);
};

export const Logout = (
  req: Request,
  res: Response,
  next: NextFunction,
): void => {
  req.logout((logoutError) => {
    if (logoutError) {
      next(logoutError);
      return;
    }

    req.session.destroy((sessionError) => {
      if (sessionError) {
        next(sessionError);
        return;
      }

      res.clearCookie(sessionCookieName, sessionCookieOptions);
      res.clearCookie(csrfCookieName, {
        httpOnly: true,
        sameSite: "strict",
        secure: process.env.NODE_ENV === "production",
        path: "/",
      });
      res.redirect("/");
    });
  });
};
