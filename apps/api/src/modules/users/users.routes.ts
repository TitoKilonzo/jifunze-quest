import { Router } from "express";
import { todo } from "../../shared/todo";

/** Mounted under /admin, which already requires the ADMIN role. */
export const userAdminRoutes = Router();
userAdminRoutes.get("/users", todo("JQ-107", "Backend", "List and search users (paginated)"));
userAdminRoutes.post("/users", todo("JQ-108", "Backend", "Create user accounts and assign roles, with audit log"));
userAdminRoutes.post("/schools", todo("JQ-701", "Backend", "Manage schools, classrooms and enrolment"));
