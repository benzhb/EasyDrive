import { Router } from "express";
import { HomePage } from "../controllers/MainController.ts";
import { Logout } from "../controllers/LoginController.ts";

const MainRouter = Router();

MainRouter.get("/", HomePage);
MainRouter.post("/log-out", Logout);

export default MainRouter;
