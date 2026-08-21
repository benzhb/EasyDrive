import { Router } from "express";
import { userDashboardPage } from "../controllers/UserController.ts";

const UserRouter = Router({ mergeParams: true });

// "/:username"
UserRouter.get("/", userDashboardPage);

export default UserRouter;
