/**
 * Processa datas com segurança em formato brasileiro (DD/MM/AAAA), ISO (AAAA-MM-DD),
 * objetos Date ou palavras-chave como 'hoje'.
 * Retorna null se a data for inválida ou vazia, evitando exceções no Prisma.
 */
export function parseFlexibleDate(val?: any): Date | null {
  if (!val) return null;

  if (val instanceof Date) {
    return isNaN(val.getTime()) ? null : val;
  }

  if (typeof val === "string") {
    const trimmed = val.trim();
    const lower = trimmed.toLowerCase();

    if (!trimmed || lower === "undefined" || lower === "null" || lower === "invalid date") {
      return null;
    }

    if (lower === "hoje" || lower === "today") {
      return new Date();
    }

    // Formato brasileiro: DD/MM/AAAA ou DD-MM-AAAA
    const brMatch = trimmed.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (brMatch) {
      const day = Number(brMatch[1]);
      const month = Number(brMatch[2]) - 1;
      const year = Number(brMatch[3]);
      const d = new Date(Date.UTC(year, month, day));
      return isNaN(d.getTime()) ? null : d;
    }

    // Formato compacto sem barras: DDMMAAAA (ex: 24051945)
    const compactBrMatch = trimmed.match(/^(\d{2})(\d{2})(\d{4})$/);
    if (compactBrMatch) {
      const day = Number(compactBrMatch[1]);
      const month = Number(compactBrMatch[2]) - 1;
      const year = Number(compactBrMatch[3]);
      const d = new Date(Date.UTC(year, month, day));
      return isNaN(d.getTime()) ? null : d;
    }

    // Formato ISO: AAAA-MM-DD
    const isoMatch = trimmed.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (isoMatch) {
      const year = Number(isoMatch[1]);
      const month = Number(isoMatch[2]) - 1;
      const day = Number(isoMatch[3]);
      const d = new Date(Date.UTC(year, month, day));
      return isNaN(d.getTime()) ? null : d;
    }

    // Outros formatos com timestamp ou timezone
    const parsed = new Date(trimmed);
    return isNaN(parsed.getTime()) ? null : parsed;
  }

  return null;
}

/**
 * Retorna o início e o fim do dia no horário de Brasília (UTC-3),
 * garantindo consistência mesmo quando o servidor roda em UTC (Render).
 */
export function getBrazilDayRange(referenceDate?: Date): { start: Date; end: Date } {
  const ref = referenceDate ? new Date(referenceDate) : new Date();
  const BRT_OFFSET_MS = 3 * 60 * 60 * 1000;

  // Se referenceDate veio de parseFlexibleDate (00:00:00Z), usa o próprio dia calendário UTC como dia BRT
  const isUtcMidnight =
    referenceDate &&
    ref.getUTCHours() === 0 &&
    ref.getUTCMinutes() === 0 &&
    ref.getUTCSeconds() === 0;

  let year: number;
  let month: number;
  let day: number;

  if (isUtcMidnight) {
    year = ref.getUTCFullYear();
    month = ref.getUTCMonth();
    day = ref.getUTCDate();
  } else {
    const brtNow = new Date(ref.getTime() - BRT_OFFSET_MS);
    year = brtNow.getUTCFullYear();
    month = brtNow.getUTCMonth();
    day = brtNow.getUTCDate();
  }

  // 00:00:00 BRT = 03:00:00 UTC do mesmo dia; 23:59:59.999 BRT = 02:59:59.999 UTC do dia seguinte
  const start = new Date(Date.UTC(year, month, day, 3, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, day + 1, 2, 59, 59, 999));
  return { start, end };
}
