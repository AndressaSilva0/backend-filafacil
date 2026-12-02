import { prisma } from "../config/prisma";
import { ServiceType } from "@prisma/client";
import { resolveServiceType } from "../utils/ticketCode";

export class RoomService {
  static async listRooms() {
    return prisma.room.findMany({
      orderBy: { name: "asc" },
      include: {
        assignedUser: {
          select: {
            id: true,
            name: true,
            email: true,
            role: true,
          },
        },
      },
    });
  }

  static async getRoomById(id: string) {
    const room = await prisma.room.findUnique({
      where: { id },
      include: {
        assignedUser: true,
      },
    });

    if (!room) {
      throw new Error("Sala não encontrada.");
    }

    return room;
  }

  static async createRoom(data: {
    name: string;
    label?: string;
    defaultService?: string;
    assignedProfessional?: string | null;
    assignedUserId?: string | null;
  }) {
    const existing = await prisma.room.findFirst({
      where: { name: { equals: data.name.trim(), mode: "insensitive" } },
    });
    if (existing) {
      throw new Error(`Já existe uma sala cadastrada com o nome "${data.name.trim()}".`);
    }

    const { service } = resolveServiceType(data.defaultService);
    let assignedProfessional = data.assignedProfessional?.trim() || null;
    let assignedUserId = data.assignedUserId || null;

    if (assignedUserId) {
      const user = await prisma.user.findUnique({ where: { id: assignedUserId } });
      if (!user) throw new Error("Profissional selecionado não encontrado.");
      if (!assignedProfessional) assignedProfessional = user.name;
    }

    return prisma.room.create({
      data: {
        name: data.name.trim(),
        label: data.label?.trim() || data.name.trim(),
        defaultService: service,
        assignedProfessional,
        assignedUserId,
      },
      include: {
        assignedUser: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }

  static async updateRoom(
    id: string,
    data: {
      name?: string;
      label?: string;
      defaultService?: string;
      assignedProfessional?: string | null;
      assignedUserId?: string | null;
    }
  ) {
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = data.name.trim();
    if (data.label !== undefined) updateData.label = data.label.trim();
    if (data.defaultService !== undefined) {
      const { service } = resolveServiceType(data.defaultService);
      updateData.defaultService = service;
    }
    if (data.assignedUserId !== undefined) {
      if (data.assignedUserId) {
        const user = await prisma.user.findUnique({ where: { id: data.assignedUserId } });
        if (!user) throw new Error("Profissional selecionado não encontrado.");
        updateData.assignedUserId = user.id;
        updateData.assignedProfessional =
          data.assignedProfessional !== undefined ? (data.assignedProfessional || user.name) : user.name;
      } else {
        updateData.assignedUserId = null;
        if (data.assignedProfessional === undefined) {
          updateData.assignedProfessional = null;
        }
      }
    }
    if (data.assignedProfessional !== undefined) {
      updateData.assignedProfessional = data.assignedProfessional ? data.assignedProfessional.trim() : null;
    }

    return prisma.room.update({
      where: { id },
      data: updateData,
      include: {
        assignedUser: {
          select: { id: true, name: true, email: true, role: true },
        },
      },
    });
  }

  static async deleteRoom(id: string) {
    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) {
      throw new Error("Sala não encontrada.");
    }

    await prisma.$transaction([
      prisma.ticket.updateMany({
        where: { roomId: id },
        data: { roomId: null },
      }),
      prisma.room.delete({ where: { id } }),
    ]);

    return { message: `Sala "${room.name}" removida com sucesso.` };
  }

  static async assignProfessional(
    roomId: string,
    userId?: string | null,
    professionalName?: string | null
  ) {
    let validUserId: string | null = null;
    let nameToAssign: string | null = professionalName ? professionalName.trim() : null;

    if (userId) {
      const user = await prisma.user.findUnique({
        where: { id: userId },
      });

      if (!user) {
        throw new Error("Operador não encontrado.");
      }

      validUserId = user.id;
      if (!nameToAssign) {
        nameToAssign = user.name;
      }
    }

    const room = await prisma.room.update({
      where: { id: roomId },
      data: {
        assignedUserId: validUserId,
        assignedProfessional: nameToAssign,
      },
      include: {
        assignedUser: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    return room;
  }
}

