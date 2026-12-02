import { Response } from "express";
import { z } from "zod";
import { AuthenticatedRequest } from "../middlewares/auth.middleware";
import { AdminService } from "../services/admin.service";

export const createProfessionalSchema = z.object({
  name: z.string().min(2, "O nome do profissional é obrigatório."),
  role: z.string().optional(),
  unit: z.string().optional(),
  phone: z.string().optional().nullable(),
  registrationNumber: z.string().optional().nullable(),
  cpf: z.string().optional().nullable(),
  email: z.string().optional().nullable(),
  password: z.string().optional().nullable(),
});

export const updateProfessionalSchema = createProfessionalSchema.partial();

export class AdminController {
  static async listProfessionals(_req: AuthenticatedRequest, res: Response) {
    try {
      const professionals = await AdminService.listProfessionals();
      res.json(professionals);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  }

  static async createProfessional(req: AuthenticatedRequest, res: Response) {
    try {
      const professional = await AdminService.createProfessional(req.body);
      res.status(201).json({
        message: `Profissional "${professional.name}" cadastrado com sucesso!`,
        professional,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async updateProfessional(req: AuthenticatedRequest, res: Response) {
    try {
      const id = String(req.params.id);
      const professional = await AdminService.updateProfessional(id, req.body);
      res.json({
        message: `Profissional "${professional.name}" atualizado com sucesso!`,
        professional,
      });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }

  static async deleteProfessional(req: AuthenticatedRequest, res: Response) {
    try {
      const id = String(req.params.id);
      const requesterId = req.user!.userId;
      const result = await AdminService.deleteProfessional(id, requesterId);
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  }
}

