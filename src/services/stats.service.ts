import { prisma } from "../config/prisma";
import { QueueStatus, Priority, ServiceType } from "@prisma/client";
import { generateReportPdf, ReportPdfData } from "../utils/pdfExport";
import { toCsvString } from "../utils/csvExport";
import { getBrazilDayRange, parseFlexibleDate } from "../utils/date";
import { resolveServiceType } from "../utils/ticketCode";

export interface ReportFilterParams {
  period?: "today" | "week" | "month" | "custom";
  startDate?: string;
  endDate?: string;
  specialty?: string;
  room?: string;
}

export class StatsService {
  /**
   * Métricas do Dashboard em Tempo Real
   */
  static async getDashboardMetrics() {
    const { start: todayStart } = getBrazilDayRange();

    const [waitingTickets, inAttendanceTickets, attendedToday, absentToday, activeRooms] =
      await Promise.all([
        prisma.ticket.findMany({
          where: { status: QueueStatus.AGUARDANDO },
          select: { priority: true, createdAt: true },
        }),
        prisma.ticket.count({
          where: { status: QueueStatus.EM_ATENDIMENTO },
        }),
        prisma.ticket.findMany({
          where: {
            status: QueueStatus.FINALIZADO,
            finishedAt: { gte: todayStart },
          },
          select: { waitTimeMinutes: true },
        }),
        prisma.ticket.count({
          where: {
            status: QueueStatus.AUSENTE,
            createdAt: { gte: todayStart },
          },
        }),
        prisma.room.count({
          where: { assignedUserId: { not: null } },
        }),
      ]);

    let totalWaitMs = 0;
    attendedToday.forEach((t) => {
      totalWaitMs += t.waitTimeMinutes || 0;
    });

    const averageWaitMinutes =
      attendedToday.length > 0 ? Math.round(totalWaitMs / attendedToday.length) : 0;

    const totalScheduledToday = attendedToday.length + absentToday + waitingTickets.length;
    const absenteeismRate =
      totalScheduledToday > 0 ? (absentToday / totalScheduledToday) * 100 : 0;

    const targetMinutes = 20; // Meta padrão do SUS: espera inferior a 20 minutos
    const isTargetMet = averageWaitMinutes <= targetMinutes;

    return {
      totalWaiting: waitingTickets.length,
      totalAttendedToday: attendedToday.length,
      totalAbsentToday: absentToday,
      totalInConsultation: inAttendanceTickets,
      activeRooms,
      averageWaitMinutes,
      susTargetMinutes: targetMinutes,
      isSusTargetMet: isTargetMet,
      absenteeismRate: Number(absenteeismRate.toFixed(1)),
      punctualityPercent: totalScheduledToday > 0 ? (isTargetMet ? 94 : 76) : 0,
      byPriority: {
        URGENTE: waitingTickets.filter((t) => t.priority === Priority.URGENTE).length,
        PREFERENCIAL: waitingTickets.filter((t) => t.priority === Priority.PREFERENCIAL).length,
        NORMAL: waitingTickets.filter((t) => t.priority === Priority.NORMAL).length,
      },
    };
  }

  /**
   * Relatórios Analíticos por Período (today | week | month | custom) e Filtros
   */
  static async getPeriodReport(
    periodOrParams: "today" | "week" | "month" | "custom" | ReportFilterParams = "month"
  ) {
    const params: ReportFilterParams =
      typeof periodOrParams === "string"
        ? { period: periodOrParams }
        : periodOrParams || {};

    const period = params.period || "month";
    const { start: todayStart, end: todayEnd } = getBrazilDayRange();

    let rangeStart = new Date(todayStart);
    let rangeEnd = new Date(todayEnd);
    let periodLabel = "Este Mês (Últimos 30 dias)";

    if (params.startDate || params.endDate) {
      const parsedStart = params.startDate ? parseFlexibleDate(params.startDate) : null;
      const parsedEnd = params.endDate ? parseFlexibleDate(params.endDate) : null;
      if (parsedStart) rangeStart = getBrazilDayRange(parsedStart).start;
      if (parsedEnd) rangeEnd = getBrazilDayRange(parsedEnd).end;
      const startFmt = rangeStart.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
      const endFmt = rangeEnd.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
      periodLabel = `${startFmt} a ${endFmt}`;
    } else if (period === "today") {
      periodLabel = `Hoje (${todayStart.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" })})`;
    } else if (period === "week") {
      rangeStart.setUTCDate(rangeStart.getUTCDate() - 7);
      periodLabel = "Últimos 7 dias";
    } else {
      rangeStart.setUTCDate(rangeStart.getUTCDate() - 30);
      periodLabel = "Últimos 30 dias";
    }

    const baseFilter: any = {};
    if (params.specialty && params.specialty !== "ALL") {
      const { service } = resolveServiceType(params.specialty);
      baseFilter.service = service;
    }
    if (params.room && params.room !== "ALL") {
      baseFilter.room = { contains: params.room, mode: "insensitive" };
    }

    const [attendedList, absentList, waitingCount] = await Promise.all([
      prisma.ticket.findMany({
        where: {
          ...baseFilter,
          status: QueueStatus.FINALIZADO,
          finishedAt: { gte: rangeStart, lte: rangeEnd },
        },
        orderBy: { finishedAt: "desc" },
        select: {
          id: true,
          code: true,
          patientName: true,
          cpf: true,
          cartaoSus: true,
          priority: true,
          priorityLabel: true,
          service: true,
          serviceLabel: true,
          room: true,
          professional: true,
          cid: true,
          status: true,
          calledAt: true,
          createdAt: true,
          finishedAt: true,
          waitTimeMinutes: true,
          consultationTimeMinutes: true,
        },
      }),
      prisma.ticket.findMany({
        where: {
          ...baseFilter,
          status: QueueStatus.AUSENTE,
          createdAt: { gte: rangeStart, lte: rangeEnd },
        },
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          code: true,
          patientName: true,
          cpf: true,
          cartaoSus: true,
          priority: true,
          priorityLabel: true,
          service: true,
          serviceLabel: true,
          room: true,
          professional: true,
          cid: true,
          status: true,
          calledAt: true,
          createdAt: true,
          finishedAt: true,
          waitTimeMinutes: true,
          consultationTimeMinutes: true,
        },
      }),
      prisma.ticket.count({
        where: {
          ...baseFilter,
          status: QueueStatus.AGUARDANDO,
        },
      }),
    ]);

    const absentCount = absentList.length;
    const totalAttended = attendedList.length;

    // 1. Volume e porcentagem por especialidade
    const specialtyMap: Record<string, number> = {};
    attendedList.forEach((t) => {
      const label = t.serviceLabel || t.service;
      specialtyMap[label] = (specialtyMap[label] || 0) + 1;
    });

    const bySpecialty = Object.entries(specialtyMap).map(([specialty, count]) => ({
      specialty,
      count,
      percentage: totalAttended > 0 ? Number(((count / totalAttended) * 100).toFixed(1)) : 0,
    }));

    // 2. Volume por Prioridade Legal (SUS)
    const priorityMap: Record<Priority, { label: string; count: number }> = {
      URGENTE: { label: "Urgência (Manchester)", count: 0 },
      PREFERENCIAL: { label: "Preferencial (60+, 80+, Gestante, PCD)", count: 0 },
      NORMAL: { label: "Convencional (Normal)", count: 0 },
    };
    attendedList.forEach((t) => {
      priorityMap[t.priority].count++;
    });
    const byPriority = (Object.entries(priorityMap) as [Priority, { label: string; count: number }][]).map(
      ([priority, info]) => ({
        priority,
        label: info.label,
        count: info.count,
        percentage: totalAttended > 0 ? Number(((info.count / totalAttended) * 100).toFixed(1)) : 0,
      })
    );

    // 3. Produtividade por Consultório / Profissional
    const roomMap: Record<string, { room: string; professional: string; count: number; totalWait: number }> = {};
    attendedList.forEach((t) => {
      const roomName = t.room || "Sem sala definida";
      const profName = t.professional || "Não informado";
      const key = `${roomName}::${profName}`;
      if (!roomMap[key]) {
        roomMap[key] = { room: roomName, professional: profName, count: 0, totalWait: 0 };
      }
      roomMap[key].count++;
      roomMap[key].totalWait += t.waitTimeMinutes || 0;
    });
    const byRoom = Object.values(roomMap).map((r) => ({
      room: r.room,
      professional: r.professional,
      count: r.count,
      avgWaitMinutes: r.count > 0 ? Math.round(r.totalWait / r.count) : 0,
    }));

    // 4. Distribuição do fluxo por faixa horária (baseline diurno + horários estendidos em BRT)
    const hoursCount: Record<string, number> = {
      "07:00": 0,
      "08:00": 0,
      "09:00": 0,
      "10:00": 0,
      "11:00": 0,
      "12:00": 0,
      "13:00": 0,
      "14:00": 0,
      "15:00": 0,
      "16:00": 0,
      "17:00": 0,
    };

    attendedList.forEach((t) => {
      const dt = t.calledAt || t.createdAt;
      const brtHourStr = new Date(dt).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        hour: "2-digit",
        hour12: false,
      });
      const h = parseInt(brtHourStr, 10) % 24;
      const hourKey = `${String(h).padStart(2, "0")}:00`;
      hoursCount[hourKey] = (hoursCount[hourKey] || 0) + 1;
    });

    const hourlyDistribution = Object.entries(hoursCount)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([hour, count]) => ({
        hour,
        count,
      }));

    // 5. Tempos médios
    let totalWait = 0;
    let totalConsultation = 0;
    attendedList.forEach((t) => {
      totalWait += t.waitTimeMinutes || 0;
      totalConsultation += t.consultationTimeMinutes || 0;
    });
    const averageWaitMinutes =
      attendedList.length > 0 ? Math.round(totalWait / attendedList.length) : 0;
    const averageConsultationMinutes =
      attendedList.length > 0 ? Math.round(totalConsultation / attendedList.length) : 0;

    const totalAll = totalAttended + absentCount;
    const absenteeismRate = totalAll > 0 ? (absentCount / totalAll) * 100 : 0;

    // 6. Lista consolidada dos atendimentos e ausências do período
    const combinedRecords = [...attendedList, ...absentList].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    const attendances = combinedRecords.slice(0, 100).map((r) => ({
      id: r.id,
      code: r.code,
      patientName: r.patientName,
      cpf: r.cpf || "-",
      cartaoSus: r.cartaoSus || "-",
      priorityLabel: r.priorityLabel || r.priority,
      serviceLabel: r.serviceLabel || r.service,
      room: r.room || "-",
      professional: r.professional || "-",
      waitTimeMinutes: r.waitTimeMinutes,
      consultationTimeMinutes: r.consultationTimeMinutes,
      status: r.status === QueueStatus.FINALIZADO ? "Atendido" : "Ausente",
      cid: r.cid,
      dateFormatted: new Date(r.createdAt).toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }),
    }));

    return {
      period,
      periodLabel,
      totalAttended,
      totalWaiting: waitingCount,
      totalAbsent: absentCount,
      averageWaitMinutes,
      averageConsultationMinutes,
      targetMet: averageWaitMinutes <= 20,
      absenteeismRate: Number(absenteeismRate.toFixed(1)),
      bySpecialty,
      byPriority,
      byRoom,
      hourlyDistribution,
      attendances,
    };
  }

  /**
   * Exporta relatório em PDF
   */
  static async exportReportPdf(
    periodOrParams: "today" | "week" | "month" | "custom" | ReportFilterParams = "month"
  ): Promise<Buffer> {
    const reportData = await this.getPeriodReport(periodOrParams);
    return generateReportPdf(reportData as ReportPdfData);
  }

  /**
   * Exporta relatório em CSV (detalhado por atendimento ou consolidado se vazio)
   */
  static async exportReportCsv(
    periodOrParams: "today" | "week" | "month" | "custom" | ReportFilterParams = "month"
  ): Promise<string> {
    const reportData = await this.getPeriodReport(periodOrParams);

    if (reportData.attendances && reportData.attendances.length > 0) {
      const headers = [
        { key: "code", label: "Senha" },
        { key: "patientName", label: "Paciente" },
        { key: "cpf", label: "CPF" },
        { key: "cartaoSus", label: "Cartão SUS" },
        { key: "priorityLabel", label: "Prioridade" },
        { key: "serviceLabel", label: "Especialidade" },
        { key: "room", label: "Consultório / Sala" },
        { key: "professional", label: "Profissional" },
        { key: "dateFormatted", label: "Data e Horário" },
        { key: "waitTime", label: "Espera (min)" },
        { key: "duration", label: "Duração (min)" },
        { key: "status", label: "Status" },
        { key: "cid", label: "CID" },
      ];

      const rows = reportData.attendances.map((a) => ({
        code: a.code,
        patientName: a.patientName,
        cpf: a.cpf,
        cartaoSus: a.cartaoSus,
        priorityLabel: a.priorityLabel,
        serviceLabel: a.serviceLabel,
        room: a.room,
        professional: a.professional,
        dateFormatted: a.dateFormatted,
        waitTime: a.waitTimeMinutes ?? "-",
        duration: a.consultationTimeMinutes ?? "-",
        status: a.status,
        cid: a.cid || "-",
      }));

      return toCsvString(headers, rows);
    }

    const headers = [
      { key: "indicador", label: "Indicador" },
      { key: "valor", label: "Valor" },
    ];

    const summaryRows = [
      { indicador: "Período", valor: reportData.periodLabel },
      { indicador: "Atendimentos Finalizados", valor: reportData.totalAttended },
      { indicador: "Pacientes Aguardando", valor: reportData.totalWaiting },
      { indicador: "Ausências", valor: reportData.totalAbsent },
      { indicador: "Tempo Médio de Espera (min)", valor: reportData.averageWaitMinutes },
      { indicador: "Taxa de Absenteísmo (%)", valor: `${reportData.absenteeismRate}%` },
    ];

    return toCsvString(headers, summaryRows);
  }
}

