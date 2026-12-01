import type { CourseDay, ScriptLine, VocabItem } from "./types";

/**
 * Roteiro falado de um dia (lição + vocabulário + gramática).
 *
 * Tela bloqueada: NÃO tocar isto frase a frase com Web Audio, speechSynthesis
 * ou um <audio> trocando src a cada clip. O browser suspende JavaScript e o
 * AudioContext quando a tela apaga, e a lição morre no meio.
 * O player usa um MP3 contínuo por dia (scripts/build-french-lessons.mjs)
 * num único elemento <audio> + Media Session. Ver frenchLessonPlayer.ts.
 * As vozes são neurais (fr-FR e pt-BR), geradas nesse script. Não volte ao
 * Google Translate TTS: ele engole números e soa robótico.
 */

const RECAP_INTRO = "Agora vamos recapitular o que aprendemos.";
const RECAP_OUTRO = "Fim da recapitulação do vocabulário.";
const GRAMMAR_INTRO_PREFIX = "Agora a gramática do dia.";
const GRAMMAR_OUTRO = "Fim da gramática de hoje. Bom treino.";

/** Limpa entradas tipo "je m'appelle…" ou "enchanté / enchantée". */
export function vocabFrenchForms(fr: string): string[] {
  return fr
    .split(" / ")
    .map((part) => part.replace(/…/g, "").replace(/\.\.\./g, "").trim())
    .filter(Boolean);
}

export function buildVocabRecapAudio(vocab: VocabItem[]): ScriptLine[] {
  if (vocab.length === 0) return [];

  const lines: ScriptLine[] = [{ lang: "pt", text: RECAP_INTRO }];

  for (const item of vocab) {
    const forms = vocabFrenchForms(item.fr);
    for (const form of forms) {
      lines.push({ lang: "fr", text: form });
    }
    lines.push({ lang: "pt", text: item.pt });
  }

  lines.push({ lang: "pt", text: RECAP_OUTRO });
  return lines;
}

export function buildGrammarAudio(grammar: CourseDay["grammar"]): ScriptLine[] {
  if (!grammar?.title || grammar.points.length === 0) return [];

  const lines: ScriptLine[] = [
    { lang: "pt", text: GRAMMAR_INTRO_PREFIX },
    { lang: "pt", text: `Gramática. ${grammar.title}.` },
  ];

  for (const point of grammar.points) {
    lines.push({ lang: "pt", text: point });
  }

  lines.push({ lang: "pt", text: GRAMMAR_OUTRO });
  return lines;
}

/** Roteiro completo: lição + vocabulário + gramática. */
export function buildFullDayAudio(day: CourseDay): ScriptLine[] {
  return [
    ...day.lessonAudio,
    ...buildVocabRecapAudio(day.vocab),
    ...buildGrammarAudio(day.grammar),
  ];
}

export const dayAudioRecapPhrases = {
  intro: RECAP_INTRO,
  outro: RECAP_OUTRO,
  grammarIntroPrefix: GRAMMAR_INTRO_PREFIX,
  grammarOutro: GRAMMAR_OUTRO,
} as const;
