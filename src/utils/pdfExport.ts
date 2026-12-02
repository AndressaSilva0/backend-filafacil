import PDFDocument from "pdfkit";

export interface ReportPdfData {
  period: string;
  periodLabel?: string;
  totalAttended: number;
  totalWaiting: number;
  totalAbsent: number;
  averageWaitMinutes: number;
  averageConsultationMinutes?: number;
  targetMet: boolean;
  absenteeismRate: number;
  bySpecialty: { specialty: string; count: number; percentage: number }[];
  byPriority?: { priority: string; label: string; count: number; percentage: number }[];
  byRoom?: { room: string; professional: string; count: number; avgWaitMinutes: number }[];
  hourlyDistribution: { hour: string; count: number }[];
  attendances?: {
    code: string;
    patientName: string;
    priorityLabel: string;
    serviceLabel: string;
    room: string;
    professional: string;
    waitTimeMinutes: number | null;
    status: string;
    cid?: string | null;
    dateFormatted: string;
  }[];
}

export function generateReportPdf(data: ReportPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: "A4" });
      const buffers: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));

      const generatedAt = new Date().toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      });
      const periodText = data.periodLabel || data.period.toUpperCase();

      // Cabeçalho Oficial
      doc
        .fillColor("#0f2d59")
        .fontSize(18)
        .text("FILAFÁCIL UBS — RELATÓRIO ANALÍTICO DE ATENDIMENTOS", { align: "center" })
        .moveDown(0.3);

      doc
        .fillColor("#64748b")
        .fontSize(10)
        .text(`Período: ${periodText}  •  Gerado em: ${generatedAt} (Horário de Brasília)`, {
          align: "center",
        })
        .moveDown(1);

      doc
        .strokeColor("#cbd5e1")
        .lineWidth(1)
        .moveTo(40, doc.y)
        .lineTo(555, doc.y)
        .stroke()
        .moveDown(1);

      // 1. Indicadores Gerais
      doc.fillColor("#0f2d59").fontSize(13).text("1. Indicadores Gerais de Atendimento").moveDown(0.4);

      doc
        .fontSize(10)
        .fillColor("#334155")
        .text(`• Atendimentos Finalizados: ${data.totalAttended}`)
        .text(`• Pacientes Aguardando na Fila: ${data.totalWaiting}`)
        .text(`• Ausências / Desistências: ${data.totalAbsent} (Taxa de Absenteísmo: ${data.absenteeismRate.toFixed(1)}%)`)
        .text(`• Tempo Médio de Espera: ${data.averageWaitMinutes} minutos`)
        .text(`• Duração Média das Consultas: ${data.averageConsultationMinutes ?? 0} minutos`)
        .text(
          `• Meta do SUS (< 20 min espera): ${
            data.totalAttended === 0
              ? "Sem atendimentos finalizados no período"
              : data.targetMet
              ? "ATINGIDA (Conforme)"
              : "ACIMA DA META (Atenção Operacional)"
          }`
        )
        .moveDown(1.2);

      // 2. Classificação por Prioridade SUS
      if (data.byPriority && data.byPriority.length > 0) {
        doc.fillColor("#0f2d59").fontSize(13).text("2. Distribuição por Prioridade Legal (SUS)").moveDown(0.4);
        data.byPriority.forEach((p) => {
          doc
            .fontSize(10)
            .fillColor("#334155")
            .text(`  - ${p.label}: ${p.count} atendimento(s) (${p.percentage.toFixed(1)}%)`);
        });
        doc.moveDown(1.2);
      }

      // 3. Distribuição por Especialidade
      doc.fillColor("#0f2d59").fontSize(13).text("3. Atendimentos por Especialidade").moveDown(0.4);
      if (data.bySpecialty.length === 0) {
        doc.fontSize(10).fillColor("#64748b").text("  Nenhum atendimento por especialidade no período.");
      } else {
        data.bySpecialty.forEach((s) => {
          doc
            .fontSize(10)
            .fillColor("#334155")
            .text(`  - ${s.specialty}: ${s.count} atendimento(s) (${s.percentage.toFixed(1)}%)`);
        });
      }
      doc.moveDown(1.2);

      // 4. Produtividade por Consultório / Profissional
      if (data.byRoom && data.byRoom.length > 0) {
        doc.fillColor("#0f2d59").fontSize(13).text("4. Atendimentos por Consultório / Profissional").moveDown(0.4);
        data.byRoom.forEach((r) => {
          doc
            .fontSize(10)
            .fillColor("#334155")
            .text(`  - ${r.room} (${r.professional}): ${r.count} atendimento(s) • Espera média: ${r.avgWaitMinutes} min`);
        });
        doc.moveDown(1.2);
      }

      // 5. Fluxo por Faixa Horária
      doc.fillColor("#0f2d59").fontSize(13).text("5. Distribuição do Fluxo Horário (BRT)").moveDown(0.4);
      const nonZeroHours = data.hourlyDistribution.filter((h) => h.count > 0);
      if (nonZeroHours.length === 0) {
        doc.fontSize(10).fillColor("#64748b").text("  Nenhuma chamada registrada nas faixas horárias deste período.");
      } else {
        data.hourlyDistribution.forEach((h) => {
          if (h.count > 0) {
            doc.fontSize(10).fillColor("#334155").text(`  - ${h.hour}: ${h.count} atendimento(s)`);
          }
        });
      }
      doc.moveDown(1.2);

      // 6. Relação Detalhada de Atendimentos
      if (data.attendances && data.attendances.length > 0) {
        if (doc.y > 650) doc.addPage();
        doc.fillColor("#0f2d59").fontSize(13).text("6. Registro Detalhado de Atendimentos").moveDown(0.5);

        data.attendances.slice(0, 40).forEach((item, idx) => {
          if (doc.y > 735) doc.addPage();
          const waitText = item.waitTimeMinutes !== null ? `${item.waitTimeMinutes} min` : "-";
          const cidText = item.cid ? ` | CID: ${item.cid}` : "";
          doc
            .fontSize(9.5)
            .fillColor("#0f172a")
            .text(`${idx + 1}. [${item.code}] ${item.patientName} (${item.status}) — ${item.dateFormatted}`);
          doc
            .fontSize(8.5)
            .fillColor("#475569")
            .text(`    ${item.serviceLabel} • ${item.room} • ${item.professional} • Espera: ${waitText}${cidText}`)
            .moveDown(0.3);
        });
      }

      // Rodapé
      doc
        .moveDown(1.5)
        .fontSize(8)
        .fillColor("#94a3b8")
        .text(
          "FilaFácil UBS • Relatório Operacional de Atenção Primária à Saúde",
          { align: "center" }
        );

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
