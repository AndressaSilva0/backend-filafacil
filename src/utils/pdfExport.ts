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

const PAGE_LEFT = 40;
const PAGE_WIDTH = 515; // 595 (A4) - 80 margens
const PAGE_BOTTOM_LIMIT = 755;

function ensureSpace(doc: PDFKit.PDFDocument, neededHeight: number): void {
  if (doc.y + neededHeight > PAGE_BOTTOM_LIMIT) {
    doc.addPage();
  }
}

function drawSectionHeader(doc: PDFKit.PDFDocument, title: string, subtitle?: string): void {
  ensureSpace(doc, 46);
  const startY = doc.y;
  doc
    .fillColor("#0f2d59")
    .rect(PAGE_LEFT, startY + 2, 4, 15)
    .fill();
  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .fillColor("#0f2d59")
    .text(title, PAGE_LEFT + 11, startY);

  if (subtitle) {
    doc
      .font("Helvetica")
      .fontSize(8.5)
      .fillColor("#64748b")
      .text(subtitle, PAGE_LEFT + 11, startY + 15);
    doc.y = startY + 30;
  } else {
    doc.y = startY + 21;
  }
}

function buildExecutiveInsights(data: ReportPdfData): string[] {
  const totalConcluded = data.totalAttended + data.totalAbsent;
  const attendancePct = totalConcluded > 0 ? ((data.totalAttended / totalConcluded) * 100).toFixed(1) : "0.0";
  const insights: string[] = [];

  if (data.totalAttended === 0 && data.totalAbsent === 0) {
    insights.push(
      `• Volume no período: não foram finalizados atendimentos nem registradas ausências neste recorte (${data.totalWaiting} paciente(s) aguardando atualmente na fila).`
    );
    return insights;
  }

  const slaText =
    data.totalAttended === 0
      ? "sem atendimentos finalizados para aferir a meta"
      : data.targetMet
      ? `DENTRO da meta de referência do SUS (<= 20 min), com média de ${data.averageWaitMinutes} min`
      : `ACIMA da meta de referência do SUS (<= 20 min), atingindo média de ${data.averageWaitMinutes} min (+${data.averageWaitMinutes - 20} min)`;

  insights.push(
    `• Desempenho e SLA de Espera: foram concluídos ${data.totalAttended} atendimento(s) com duração média de ${
      data.averageConsultationMinutes ?? 0
    } min e espera ${slaText}.`
  );

  insights.push(
    `• Adesão e Absenteísmo: taxa de comparecimento de ${attendancePct}% e absenteísmo de ${data.absenteeismRate.toFixed(
      1
    )}% (${data.totalAbsent} ausência(s)), restando ${data.totalWaiting} paciente(s) na fila ativa.`
  );

  if (data.bySpecialty.length > 0) {
    const topSpec = [...data.bySpecialty].sort((a, b) => b.count - a.count)[0];
    if (topSpec && topSpec.count > 0) {
      insights.push(
        `• Demanda Principal: a especialidade com maior procura foi "${topSpec.specialty}", concentrando ${topSpec.count} atendimento(s) (${topSpec.percentage.toFixed(
          1
        )}% do total).`
      );
    }
  }

  const activeHours = data.hourlyDistribution.filter((h) => h.count > 0);
  if (activeHours.length > 0) {
    const peakHour = [...activeHours].sort((a, b) => b.count - a.count)[0];
    insights.push(
      `• Pico de Fluxo (BRT): o maior volume de chamadas ocorreu na faixa das ${peakHour.hour.replace(
        ":00",
        "h"
      )}, com ${peakHour.count} atendimento(s) registrado(s).`
    );
  }

  return insights;
}

interface BarItem {
  label: string;
  count: number;
  percentage: number;
  color: string;
}

function drawHorizontalBarChart(doc: PDFKit.PDFDocument, items: BarItem[]): void {
  const rowHeight = 23;
  ensureSpace(doc, items.length * rowHeight + 12);

  const labelWidth = 175;
  const valueWidth = 95;
  const trackX = PAGE_LEFT + labelWidth + 8;
  const trackWidth = PAGE_WIDTH - labelWidth - valueWidth - 16;

  items.forEach((item) => {
    const y = doc.y;
    const pct = Math.max(0, Math.min(100, item.percentage));

    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor("#334155")
      .text(item.label, PAGE_LEFT, y + 3, { width: labelWidth, ellipsis: true, lineBreak: false });

    // Trilha de fundo da barra
    doc
      .fillColor("#f1f5f9")
      .roundedRect(trackX, y + 3, trackWidth, 11, 5)
      .fill();

    // Preenchimento proporcional
    if (item.count > 0) {
      const fillW = Math.max(10, (pct / 100) * trackWidth);
      doc
        .fillColor(item.color)
        .roundedRect(trackX, y + 3, fillW, 11, 5)
        .fill();
    }

    doc
      .font("Helvetica-Bold")
      .fontSize(8.5)
      .fillColor("#0f172a")
      .text(
        `${item.count} (${pct.toFixed(1)}%)`,
        trackX + trackWidth + 8,
        y + 3,
        { width: valueWidth, align: "right", lineBreak: false }
      );

    doc.y = y + rowHeight;
  });
}

function drawHourlyColumnChart(
  doc: PDFKit.PDFDocument,
  distribution: { hour: string; count: number }[]
): void {
  const chartHeight = 105;
  ensureSpace(doc, chartHeight + 48);

  const boxY = doc.y;
  doc
    .fillColor("#f8fafc")
    .strokeColor("#e2e8f0")
    .lineWidth(0.8)
    .roundedRect(PAGE_LEFT, boxY, PAGE_WIDTH, chartHeight + 28, 8)
    .fillAndStroke();

  const innerLeft = PAGE_LEFT + 14;
  const innerWidth = PAGE_WIDTH - 28;
  const plotTop = boxY + 20;
  const plotHeight = chartHeight - 18;
  const plotBottom = plotTop + plotHeight;

  // Linhas de grade horizontais
  [0.25, 0.5, 0.75, 1].forEach((ratio) => {
    const gy = plotBottom - plotHeight * ratio;
    doc
      .strokeColor("#e2e8f0")
      .lineWidth(0.5)
      .moveTo(innerLeft, gy)
      .lineTo(innerLeft + innerWidth, gy)
      .stroke();
  });

  const maxCount = Math.max(1, ...distribution.map((h) => h.count));
  const colSlot = innerWidth / Math.max(1, distribution.length);
  const barWidth = Math.min(24, Math.max(10, colSlot * 0.56));

  distribution.forEach((h, idx) => {
    const cx = innerLeft + idx * colSlot + (colSlot - barWidth) / 2;
    const isPeak = h.count > 0 && h.count >= maxCount * 0.75;
    const barH = h.count > 0 ? Math.max(8, (h.count / maxCount) * (plotHeight - 10)) : 3;
    const barY = plotBottom - barH;

    doc
      .fillColor(h.count === 0 ? "#cbd5e1" : isPeak ? "#1d4ed8" : "#60a5fa")
      .roundedRect(cx, barY, barWidth, barH, 3)
      .fill();

    if (h.count > 0) {
      doc
        .font("Helvetica-Bold")
        .fontSize(7.5)
        .fillColor(isPeak ? "#1e3a8a" : "#334155")
        .text(String(h.count), cx - 4, barY - 11, {
          width: barWidth + 8,
          align: "center",
          lineBreak: false,
        });
    }

    doc
      .font("Helvetica")
      .fontSize(7)
      .fillColor("#475569")
      .text(h.hour.replace(":00", "h"), cx - 5, plotBottom + 5, {
        width: barWidth + 10,
        align: "center",
        lineBreak: false,
      });
  });

  doc.y = boxY + chartHeight + 36;
}

function truncateText(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, maxLen - 1)}…`;
}

export function generateReportPdf(data: ReportPdfData): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({
        margins: { top: 32, bottom: 20, left: 40, right: 40 },
        size: "A4",
        bufferPages: true,
      });
      const buffers: Buffer[] = [];

      doc.on("data", (chunk: Buffer) => buffers.push(chunk));
      doc.on("end", () => resolve(Buffer.concat(buffers)));

      const generatedAt = new Date().toLocaleString("pt-BR", {
        timeZone: "America/Sao_Paulo",
      });
      const periodText = data.periodLabel || data.period.toUpperCase();
      const totalConcluded = data.totalAttended + data.totalAbsent;
      const attendancePct = totalConcluded > 0 ? ((data.totalAttended / totalConcluded) * 100).toFixed(1) : "0.0";

      // ================== 1. CABEÇALHO INSTITUCIONAL ==================
      doc
        .fillColor("#0f2d59")
        .roundedRect(PAGE_LEFT, 32, PAGE_WIDTH, 74, 10)
        .fill();

      doc
        .font("Helvetica-Bold")
        .fontSize(15)
        .fillColor("#ffffff")
        .text("FILAFÁCIL UBS — RELATÓRIO ANALÍTICO DE ATENDIMENTOS", PAGE_LEFT + 16, 46, {
          width: PAGE_WIDTH - 32,
        });

      doc
        .font("Helvetica")
        .fontSize(9.5)
        .fillColor("#bfdbfe")
        .text(
          `Recorte: ${periodText}   •   Emitido em: ${generatedAt} (Horário de Brasília)`,
          PAGE_LEFT + 16,
          69,
          { width: PAGE_WIDTH - 32 }
        );

      doc
        .font("Helvetica")
        .fontSize(8)
        .fillColor("#93c5fd")
        .text(
          "Documento gerencial com indicadores SUS, gráficos analíticos e registro auditável por consultório",
          PAGE_LEFT + 16,
          84,
          { width: PAGE_WIDTH - 32 }
        );

      doc.y = 120;

      // ================== 2. CARDS DE KPI (4 COLUNAS) ==================
      const kpiY = doc.y;
      const kpiGap = 9;
      const kpiWidth = (PAGE_WIDTH - kpiGap * 3) / 4;
      const kpiHeight = 64;

      const kpiCards = [
        {
          title: "ATENDIMENTOS",
          value: String(data.totalAttended),
          sub: `${data.totalWaiting} na fila agora`,
          accent: "#2563eb",
          bg: "#eff6ff",
        },
        {
          title: "ESPERA MÉDIA",
          value: `${data.averageWaitMinutes} min`,
          sub:
            data.totalAttended === 0
              ? "Sem finalizados"
              : data.targetMet
              ? "Dentro meta (<20m)"
              : "Acima meta (>20m)",
          accent: data.targetMet ? "#16a34a" : "#dc2626",
          bg: data.targetMet ? "#f0fdf4" : "#fef2f2",
        },
        {
          title: "COMPARECIMENTO",
          value: `${attendancePct}%`,
          sub: `${data.totalAbsent} ausência(s)`,
          accent: "#0d9488",
          bg: "#f0fdfa",
        },
        {
          title: "DURAÇÃO MÉDIA",
          value: `${data.averageConsultationMinutes ?? 0} min`,
          sub: `Absenteísmo: ${data.absenteeismRate.toFixed(1)}%`,
          accent: "#d97706",
          bg: "#fffbeb",
        },
      ];

      kpiCards.forEach((card, idx) => {
        const cx = PAGE_LEFT + idx * (kpiWidth + kpiGap);
        doc
          .fillColor(card.bg)
          .strokeColor("#cbd5e1")
          .lineWidth(0.7)
          .roundedRect(cx, kpiY, kpiWidth, kpiHeight, 8)
          .fillAndStroke();

        doc
          .fillColor(card.accent)
          .roundedRect(cx, kpiY, kpiWidth, 4, 2)
          .fill();

        doc
          .font("Helvetica-Bold")
          .fontSize(7.5)
          .fillColor("#475569")
          .text(card.title, cx + 9, kpiY + 11, { width: kpiWidth - 18, lineBreak: false });

        doc
          .font("Helvetica-Bold")
          .fontSize(16)
          .fillColor("#0f172a")
          .text(card.value, cx + 9, kpiY + 24, { width: kpiWidth - 18, lineBreak: false });

        doc
          .font("Helvetica")
          .fontSize(7.5)
          .fillColor("#475569")
          .text(card.sub, cx + 9, kpiY + 46, { width: kpiWidth - 18, lineBreak: false });
      });

      doc.y = kpiY + kpiHeight + 16;

      // ================== 3. INTERPRETAÇÃO EXECUTIVA ==================
      drawSectionHeader(
        doc,
        "1. Diagnóstico e Interpretação dos Indicadores",
        "Síntese automática para apoio à gestão da Unidade Básica de Saúde"
      );

      const insights = buildExecutiveInsights(data);
      const insightBoxY = doc.y;
      const estimatedBoxH = insights.length * 24 + 14;
      ensureSpace(doc, estimatedBoxH + 10);

      doc
        .fillColor("#f8fafc")
        .strokeColor("#cbd5e1")
        .lineWidth(0.7)
        .roundedRect(PAGE_LEFT, insightBoxY, PAGE_WIDTH, estimatedBoxH, 8)
        .fillAndStroke();

      let textY = insightBoxY + 9;
      insights.forEach((line) => {
        doc
          .font("Helvetica")
          .fontSize(8.8)
          .fillColor("#1e293b")
          .text(line, PAGE_LEFT + 12, textY, { width: PAGE_WIDTH - 24, lineGap: 2 });
        textY = doc.y + 4;
      });
      doc.y = Math.max(doc.y + 10, insightBoxY + estimatedBoxH + 12);

      // ================== 4. GRÁFICO DE PRIORIDADE LEGAL (SUS) ==================
      if (data.byPriority && data.byPriority.length > 0) {
        drawSectionHeader(
          doc,
          "2. Gráfico de Distribuição por Prioridade Legal (SUS)",
          "Proporção de atendimentos conforme classificação de risco e prioridade em lei"
        );
        const priorityColors: Record<string, string> = {
          URGENTE: "#dc2626",
          PREFERENCIAL: "#ea580c",
          NORMAL: "#2563eb",
        };
        drawHorizontalBarChart(
          doc,
          data.byPriority.map((p) => ({
            label: p.label,
            count: p.count,
            percentage: p.percentage,
            color: priorityColors[p.priority] || "#2563eb",
          }))
        );
        doc.moveDown(0.5);
      }

      // ================== 5. GRÁFICO POR ESPECIALIDADE ==================
      drawSectionHeader(
        doc,
        "3. Gráfico de Demanda por Especialidade",
        "Distribuição percentual dos atendimentos finalizados entre as áreas da unidade"
      );
      if (data.bySpecialty.length === 0) {
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#64748b")
          .text("Nenhum atendimento finalizado por especialidade neste período.", PAGE_LEFT, doc.y);
        doc.moveDown(0.8);
      } else {
        const specPalette = ["#2563eb", "#0d9488", "#d97706", "#7c3aed", "#059669"];
        drawHorizontalBarChart(
          doc,
          data.bySpecialty.map((s, idx) => ({
            label: s.specialty,
            count: s.count,
            percentage: s.percentage,
            color: specPalette[idx % specPalette.length],
          }))
        );
        doc.moveDown(0.5);
      }

      // ================== 6. GRÁFICO DE FLUXO HORÁRIO (BRT) ==================
      drawSectionHeader(
        doc,
        "4. Gráfico de Fluxo por Faixa Horária (Horário de Brasília)",
        "Colunas em azul escuro indicam os horários de maior concentração de chamadas"
      );
      const nonZeroHours = data.hourlyDistribution.filter((h) => h.count > 0);
      if (nonZeroHours.length === 0) {
        doc
          .font("Helvetica")
          .fontSize(9)
          .fillColor("#64748b")
          .text("Nenhuma chamada registrada nas faixas horárias deste período.", PAGE_LEFT, doc.y);
        doc.moveDown(0.8);
      } else {
        drawHourlyColumnChart(doc, data.hourlyDistribution);
      }

      // ================== 7. TABELA POR CONSULTÓRIO / PROFISSIONAL ==================
      if (data.byRoom && data.byRoom.length > 0) {
        drawSectionHeader(
          doc,
          "5. Produtividade por Consultório e Profissional",
          "Comparativo de volume atendido e tempo médio de espera por ponto de atendimento"
        );

        ensureSpace(doc, 26);
        const hY = doc.y;
        doc.fillColor("#0f2d59").rect(PAGE_LEFT, hY, PAGE_WIDTH, 20).fill();
        doc.font("Helvetica-Bold").fontSize(8.2).fillColor("#ffffff");
        doc.text("Consultório / Sala", PAGE_LEFT + 8, hY + 6, { width: 150, lineBreak: false });
        doc.text("Profissional", PAGE_LEFT + 162, hY + 6, { width: 185, lineBreak: false });
        doc.text("Atend.", PAGE_LEFT + 352, hY + 6, { width: 65, align: "center", lineBreak: false });
        doc.text("Espera Média", PAGE_LEFT + 422, hY + 6, { width: 85, align: "right", lineBreak: false });
        doc.y = hY + 20;

        data.byRoom.forEach((r, idx) => {
          ensureSpace(doc, 20);
          const rY = doc.y;
          doc
            .fillColor(idx % 2 === 0 ? "#ffffff" : "#f8fafc")
            .strokeColor("#e2e8f0")
            .lineWidth(0.5)
            .rect(PAGE_LEFT, rY, PAGE_WIDTH, 19)
            .fillAndStroke();

          doc.font("Helvetica-Bold").fontSize(8.2).fillColor("#0f172a");
          doc.text(truncateText(r.room, 28), PAGE_LEFT + 8, rY + 5, { width: 150, lineBreak: false });
          doc.font("Helvetica").fontSize(8.2).fillColor("#334155");
          doc.text(truncateText(r.professional, 34), PAGE_LEFT + 162, rY + 5, { width: 185, lineBreak: false });
          doc.font("Helvetica-Bold").fillColor("#1d4ed8");
          doc.text(String(r.count), PAGE_LEFT + 352, rY + 5, { width: 65, align: "center", lineBreak: false });
          doc.font("Helvetica").fillColor("#334155");
          doc.text(`${r.avgWaitMinutes} min`, PAGE_LEFT + 422, rY + 5, { width: 85, align: "right", lineBreak: false });
          doc.y = rY + 19;
        });

        doc.moveDown(0.9);
      }

      // ================== 8. TABELA DETALHADA DE ATENDIMENTOS ==================
      if (data.attendances && data.attendances.length > 0) {
        drawSectionHeader(
          doc,
          `6. Registro Detalhado de Atendimentos (${data.attendances.length} registro${
            data.attendances.length > 1 ? "s" : ""
          })`,
          "Detalhamento individual com senha, cidadão, especialidade, sala/profissional, espera e status"
        );

        const drawAttendanceHeader = () => {
          const thY = doc.y;
          doc.fillColor("#0f2d59").rect(PAGE_LEFT, thY, PAGE_WIDTH, 20).fill();
          doc.font("Helvetica-Bold").fontSize(7.8).fillColor("#ffffff");
          doc.text("Senha", PAGE_LEFT + 6, thY + 6, { width: 48, lineBreak: false });
          doc.text("Paciente", PAGE_LEFT + 56, thY + 6, { width: 120, lineBreak: false });
          doc.text("Especialidade / Sala", PAGE_LEFT + 180, thY + 6, { width: 138, lineBreak: false });
          doc.text("Profissional", PAGE_LEFT + 322, thY + 6, { width: 92, lineBreak: false });
          doc.text("Espera", PAGE_LEFT + 416, thY + 6, { width: 40, align: "center", lineBreak: false });
          doc.text("Status", PAGE_LEFT + 458, thY + 6, { width: 51, align: "center", lineBreak: false });
          doc.y = thY + 20;
        };

        ensureSpace(doc, 42);
        drawAttendanceHeader();

        data.attendances.slice(0, 60).forEach((item, idx) => {
          if (doc.y + 24 > PAGE_BOTTOM_LIMIT) {
            doc.addPage();
            drawAttendanceHeader();
          }

          const rowY = doc.y;
          doc
            .fillColor(idx % 2 === 0 ? "#ffffff" : "#f8fafc")
            .strokeColor("#e2e8f0")
            .lineWidth(0.4)
            .rect(PAGE_LEFT, rowY, PAGE_WIDTH, 23)
            .fillAndStroke();

          const waitText = item.waitTimeMinutes !== null ? `${item.waitTimeMinutes}m` : "—";
          const isAttended = item.status === "Atendido";

          doc.font("Helvetica-Bold").fontSize(7.8).fillColor("#0f2d59");
          doc.text(item.code, PAGE_LEFT + 6, rowY + 4, { width: 48, lineBreak: false });
          doc.font("Helvetica").fontSize(6.5).fillColor("#64748b");
          doc.text(item.dateFormatted.split(",")[1]?.trim() || "", PAGE_LEFT + 6, rowY + 13, {
            width: 48,
            lineBreak: false,
          });

          doc.font("Helvetica-Bold").fontSize(7.8).fillColor("#0f172a");
          doc.text(truncateText(item.patientName, 24), PAGE_LEFT + 56, rowY + 4, {
            width: 120,
            lineBreak: false,
          });
          doc.font("Helvetica").fontSize(6.6).fillColor("#64748b");
          doc.text(truncateText(item.priorityLabel, 26), PAGE_LEFT + 56, rowY + 13, {
            width: 120,
            lineBreak: false,
          });

          doc.font("Helvetica").fontSize(7.6).fillColor("#1e293b");
          doc.text(truncateText(item.serviceLabel, 25), PAGE_LEFT + 180, rowY + 4, {
            width: 138,
            lineBreak: false,
          });
          doc.font("Helvetica").fontSize(6.6).fillColor("#64748b");
          doc.text(
            truncateText(`${item.room}${item.cid ? ` • CID ${item.cid}` : ""}`, 28),
            PAGE_LEFT + 180,
            rowY + 13,
            { width: 138, lineBreak: false }
          );

          doc.font("Helvetica").fontSize(7.5).fillColor("#334155");
          doc.text(truncateText(item.professional, 18), PAGE_LEFT + 322, rowY + 7, {
            width: 92,
            lineBreak: false,
          });

          doc.font("Helvetica-Bold").fontSize(7.8).fillColor("#0f172a");
          doc.text(waitText, PAGE_LEFT + 416, rowY + 7, {
            width: 40,
            align: "center",
            lineBreak: false,
          });

          // Badge visual de Status
          doc
            .fillColor(isAttended ? "#dcfce7" : "#fee2e2")
            .roundedRect(PAGE_LEFT + 461, rowY + 5, 45, 13, 6)
            .fill();
          doc
            .font("Helvetica-Bold")
            .fontSize(6.8)
            .fillColor(isAttended ? "#166534" : "#991b1b")
            .text(item.status, PAGE_LEFT + 461, rowY + 8, {
              width: 45,
              align: "center",
              lineBreak: false,
            });

          doc.y = rowY + 23;
        });
      }

      // ================== RODAPÉ PAGINADO EM TODAS AS PÁGINAS ==================
      const pageRange = doc.bufferedPageRange();
      const totalPages = pageRange.count;
      for (let i = pageRange.start; i < pageRange.start + totalPages; i++) {
        doc.switchToPage(i);
        const savedBottomMargin = doc.page.margins.bottom;
        doc.page.margins.bottom = 0;

        doc
          .strokeColor("#e2e8f0")
          .lineWidth(0.6)
          .moveTo(PAGE_LEFT, 782)
          .lineTo(PAGE_LEFT + PAGE_WIDTH, 782)
          .stroke();

        doc
          .font("Helvetica")
          .fontSize(7.8)
          .fillColor("#64748b")
          .text(
            "FilaFácil UBS • Sistema de Acolhimento & Triagem SUS (Imperatriz - MA)",
            PAGE_LEFT,
            790,
            { width: 370, lineBreak: false }
          );
        doc
          .font("Helvetica-Bold")
          .fontSize(7.8)
          .fillColor("#475569")
          .text(
            `Página ${i + 1} de ${totalPages}`,
            PAGE_LEFT + 380,
            790,
            { width: 135, align: "right", lineBreak: false }
          );

        doc.page.margins.bottom = savedBottomMargin;
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
