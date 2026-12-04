export type NextPublishedWeek = {
  week: number;
  title: string;
};

/**
 * A pass with nothing left to review should point at the next published week.
 * Saying the next audio is missing is only true when nothing later is published.
 */
export function passedExamMessage(reviews: string[], nextWeek: NextPublishedWeek | null): string {
  if (reviews.length > 0) {
    return `Passou. Ainda vale rever: ${reviews.join("; ")}.`;
  }
  if (nextWeek) {
    return `Esta semana ficou. Semana ${nextWeek.week} · ${nextWeek.title} já está publicada, com áudio.`;
  }
  return "Esta semana ficou. A próxima semana entra aqui quando o áudio estiver publicado.";
}
