import { Router } from "express";
import {
  AdminController,
  createProfessionalSchema,
  updateProfessionalSchema,
} from "../controllers/admin.controller";
import { authMiddleware, requireAdmin } from "../middlewares/auth.middleware";
import { validateBody } from "../middlewares/validation.middleware";

const router = Router();

// Todas as rotas administrativas exigem autenticação + perfil ADMIN
router.use(authMiddleware as any, requireAdmin as any);

router.get("/professionals", AdminController.listProfessionals as any);
router.post(
  "/professionals",
  validateBody(createProfessionalSchema),
  AdminController.createProfessional as any
);
router.put(
  "/professionals/:id",
  validateBody(updateProfessionalSchema),
  AdminController.updateProfessional as any
);
router.delete("/professionals/:id", AdminController.deleteProfessional as any);

export default router;

