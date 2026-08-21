import type { Request, Response } from "express";

export const NotFoundController = (req: Request, res: Response) => {
    res.status(404).render("404");
};
