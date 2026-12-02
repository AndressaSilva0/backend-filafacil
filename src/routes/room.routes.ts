import { Router } from "express";
import {
  RoomController,
  roomSchema,
} from "../controllers/room.controller";
import { validateBody } from "../middlewares/validation.middleware";
import { authMiddleware, requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Leitura das salas é aberta para os painéis e aplicativo mobile
router.get("/", RoomController.listRooms);
router.get("/:id", RoomController.getRoomById);

// Criação, edição, exclusão e vinculação de profissionais são exclusivas do ADMIN
router.post("/", authMiddleware as any, requireAdmin as any, validateBody(roomSchema), RoomController.createRoom as any);
router.put("/:id", authMiddleware as any, requireAdmin as any, RoomController.updateRoom as any);
router.delete("/:id", authMiddleware as any, requireAdmin as any, RoomController.deleteRoom as any);
router.post("/:id/assign", authMiddleware as any, requireAdmin as any, RoomController.assignProfessional as any);

export default router;

