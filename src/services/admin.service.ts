import bcrypt from "bcryptjs";
import crypto from "crypto";
import { Role } from "@prisma/client";
import { prisma } from "../config/prisma";
import { cleanCPF, formatCPF, isValidCPF } from "../utils/cpf";

function mapRole(rawRole?: string): Role {
  const roleInput = (rawRole || "").toUpperCase();
  if (roleInput.includes("MEDIC")) return Role.MEDICO;
  if (roleInput.includes("ENFERM")) return Role.ENFERMEIRO;
  if (roleInput.includes("TEC")) return Role.TEC_ENFERMAGEM;
  if (roleInput.includes("DENT")) return Role.DENTISTA;
  if (roleInput.includes("COORD")) return Role.COORDENADOR;
  if (roleInput.includes("ACS")) return Role.ACS;
  if (roleInput.includes("ADMIN")) return Role.ADMIN;
  return Role.RECEPCIONISTA;
}

function generateValidRandomCPF(): string {
  const n = Array.from({ length: 9 }, () => Math.floor(Math.random() * 10));
  let d1 = n.reduce((total, num, i) => total + num * (10 - i), 0) % 11;
  d1 = d1 < 2 ? 0 : 11 - d1;
  let d2 = [...n, d1].reduce((total, num, i) => total + num * (11 - i), 0) % 11;
  d2 = d2 < 2 ? 0 : 11 - d2;
  return `${n[0]}${n[1]}${n[2]}.${n[3]}${n[4]}${n[5]}.${n[6]}${n[7]}${n[8]}-${d1}${d2}`;
}

export class AdminService {
  /**
   * Lista todos os profissionais cadastrados na UBS com suas salas vinculadas.
   */
  static async listProfessionals() {
    const users = await prisma.user.findMany({
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        email: true,
        cpf: true,
        role: true,
        unit: true,
        phone: true,
        registrationNumber: true,
        createdAt: true,
        assignedRooms: {
          select: {
            id: true,
            name: true,
            label: true,
            defaultService: true,
          },
        },
      },
    });

    return users.map((u) => ({
      ...u,
      hasLoginAccess: !u.email.endsWith("@interno.filafacil.ubs"),
    }));
  }

  /**
   * Cadastra um profissional real (com acesso completo via login ou cadastro rápido para escala de salas).
   */
  static async createProfessional(data: {
    name: string;
    role?: string;
    unit?: string;
    phone?: string;
    registrationNumber?: string;
    cpf?: string;
    email?: string;
    password?: string;
  }) {
    const cleanName = data.name.trim();
    if (cleanName.length < 2) {
      throw new Error("O nome completo do profissional é obrigatório.");
    }

    let formattedCpf: string;
    if (data.cpf && data.cpf.trim()) {
      const digits = cleanCPF(data.cpf);
      if (!isValidCPF(digits)) {
        throw new Error("CPF informado é inválido segundo a Receita Federal.");
      }
      formattedCpf = formatCPF(digits);
    } else {
      formattedCpf = generateValidRandomCPF();
    }

    let email: string;
    if (data.email && data.email.trim()) {
      email = data.email.trim().toLowerCase();
    } else {
      const slug = cleanName
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-z0-9]+/g, ".")
        .replace(/^\.+|\.+$/g, "")
        .slice(0, 24);
      const suffix = crypto.randomBytes(3).toString("hex");
      email = `${slug || "prof"}.${suffix}@interno.filafacil.ubs`;
    }

    const existing = await prisma.user.findFirst({
      where: {
        OR: [{ email }, { cpf: formattedCpf }],
      },
    });
    if (existing) {
      if (existing.email === email) {
        throw new Error("Já existe um profissional cadastrado com este e-mail.");
      }
      throw new Error("Já existe um profissional cadastrado com este CPF.");
    }

    const rawPassword =
      data.password && data.password.trim().length >= 6
        ? data.password.trim()
        : crypto.randomBytes(16).toString("hex");
    const hashedPassword = await bcrypt.hash(rawPassword, 10);

    const user = await prisma.user.create({
      data: {
        name: cleanName,
        cpf: formattedCpf,
        email,
        password: hashedPassword,
        role: mapRole(data.role),
        unit: data.unit?.trim() || "UBS Centro - Dr. José Silva",
        phone: data.phone?.trim() || null,
        registrationNumber: data.registrationNumber?.trim() || null,
        acceptedTerms: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        cpf: true,
        role: true,
        unit: true,
        phone: true,
        registrationNumber: true,
        createdAt: true,
        assignedRooms: {
          select: { id: true, name: true, label: true, defaultService: true },
        },
      },
    });

    return {
      ...user,
      hasLoginAccess: !user.email.endsWith("@interno.filafacil.ubs"),
    };
  }

  /**
   * Atualiza os dados de um profissional e mantém sincronizado o nome nas salas onde ele atende.
   */
  static async updateProfessional(
    id: string,
    data: {
      name?: string;
      role?: string;
      unit?: string;
      phone?: string;
      registrationNumber?: string;
      email?: string;
      cpf?: string;
      password?: string;
    }
  ) {
    const current = await prisma.user.findUnique({ where: { id } });
    if (!current) {
      throw new Error("Profissional não encontrado.");
    }

    const updateData: any = {};
    if (data.name !== undefined && data.name.trim()) updateData.name = data.name.trim();
    if (data.role !== undefined) updateData.role = mapRole(data.role);
    if (data.unit !== undefined) updateData.unit = data.unit.trim();
    if (data.phone !== undefined) updateData.phone = data.phone.trim() || null;
    if (data.registrationNumber !== undefined) {
      updateData.registrationNumber = data.registrationNumber.trim() || null;
    }

    if (data.email !== undefined && data.email.trim()) {
      const normalizedEmail = data.email.trim().toLowerCase();
      if (normalizedEmail !== current.email) {
        const dup = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (dup) throw new Error("Este e-mail já está em uso por outro operador.");
        updateData.email = normalizedEmail;
      }
    }

    if (data.cpf !== undefined && data.cpf.trim()) {
      const digits = cleanCPF(data.cpf);
      if (!isValidCPF(digits)) {
        throw new Error("CPF informado é inválido.");
      }
      const formatted = formatCPF(digits);
      if (formatted !== current.cpf) {
        const dup = await prisma.user.findUnique({ where: { cpf: formatted } });
        if (dup) throw new Error("Este CPF já está em uso por outro operador.");
        updateData.cpf = formatted;
      }
    }

    if (data.password && data.password.trim().length >= 6) {
      updateData.password = await bcrypt.hash(data.password.trim(), 10);
    }

    const updated = await prisma.user.update({
      where: { id },
      data: updateData,
      select: {
        id: true,
        name: true,
        email: true,
        cpf: true,
        role: true,
        unit: true,
        phone: true,
        registrationNumber: true,
        createdAt: true,
        assignedRooms: {
          select: { id: true, name: true, label: true, defaultService: true },
        },
      },
    });

    // Se o nome foi alterado, reflete nas salas em que ele está alocado
    if (updateData.name) {
      await prisma.room.updateMany({
        where: { assignedUserId: id },
        data: { assignedProfessional: updateData.name },
      });
    }

    return {
      ...updated,
      hasLoginAccess: !updated.email.endsWith("@interno.filafacil.ubs"),
    };
  }

  /**
   * Remove um profissional e desvincula com segurança das salas e tickets históricos.
   */
  static async deleteProfessional(id: string, requesterId: string) {
    if (id === requesterId) {
      throw new Error("Você não pode excluir sua própria conta de Administrador em uso.");
    }

    const user = await prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new Error("Profissional não encontrado.");
    }

    await prisma.$transaction([
      prisma.room.updateMany({
        where: { assignedUserId: id },
        data: { assignedUserId: null, assignedProfessional: null },
      }),
      prisma.ticket.updateMany({
        where: { userId: id },
        data: { userId: null },
      }),
      prisma.user.delete({ where: { id } }),
    ]);

    return { message: `Profissional "${user.name}" removido com sucesso.` };
  }
}

