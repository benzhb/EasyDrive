import { Router } from "express";
import { HomePage } from "../controllers/MainController.ts";
import { Logout } from "../controllers/LoginController.ts";
import { requireCsrfToken } from "../lib/security.ts";

const MainRouter = Router();

MainRouter.get("/", HomePage);
MainRouter.post("/log-out", requireCsrfToken, Logout);

export default MainRouter;
