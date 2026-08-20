import { Router } from "express";
import { HomePage } from "../controllers/MainController.ts";

const MainRouter = Router();

MainRouter.get("/", HomePage);

export default MainRouter;
