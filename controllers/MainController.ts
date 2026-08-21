import type { Request, Response } from "express";

export const HomePage = (req: Request, res: Response): void => {
  if (req.isAuthenticated()) {
    res.redirect(`/${req.user.username}`);
    return;
  }

  res.render("index");
};
