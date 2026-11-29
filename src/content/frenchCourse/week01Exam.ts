import type { ExamItem } from "./gradeExam";

/**
 * Prova escrita da semana 1. Respostas curtas em francês, uma por pergunta.
 * O áudio de domingo é a revisão falada; esta prova é o que decide passou / ainda não.
 */
export const week01Exam: ExamItem[] = [
  {
    id: "w1-bonjour-night",
    prompt: "Como se diz “boa noite”?",
    accept: ["bonsoir"],
    answerLabel: "Bonsoir",
    review: "Segunda — cumprimentos (bonsoir).",
    reviewDayId: "mon",
  },
  {
    id: "w1-salut",
    prompt: "Como se diz “oi” informal, entre amigos?",
    accept: ["salut"],
    answerLabel: "Salut",
    review: "Segunda — salut (informal).",
    reviewDayId: "mon",
  },
  {
    id: "w1-au-revoir",
    prompt: "Como se diz “tchau” educado?",
    accept: ["au revoir"],
    answerLabel: "Au revoir",
    review: "Segunda — despedidas (au revoir).",
    reviewDayId: "mon",
  },
  {
    id: "w1-ca-va",
    prompt: "Como se pergunta “como vai?”?",
    accept: ["ça va", "ça va ?"],
    answerLabel: "Ça va ?",
    review: "Segunda — ça va.",
    reviewDayId: "mon",
  },
  {
    id: "w1-et-vous",
    prompt: "No trabalho, como se diz “e você?”?",
    accept: ["et vous", "et vous ?"],
    answerLabel: "Et vous ?",
    review: "Segunda — tu vs vous. No trabalho use vous.",
    reviewDayId: "mon",
  },
  {
    id: "w1-je-mappelle",
    prompt: "Escreva em francês: eu me chamo Pedro.",
    accept: ["je m'appelle Pedro", "moi, je m'appelle Pedro", "moi je m'appelle Pedro"],
    answerLabel: "Je m'appelle Pedro.",
    review: "Terça — je m'appelle.",
    reviewDayId: "tue",
  },
  {
    id: "w1-comment-vous",
    prompt: "Formal: como se pergunta “como você se chama?”?",
    accept: ["comment vous appelez-vous", "comment vous appelez-vous ?"],
    answerLabel: "Comment vous appelez-vous ?",
    review: "Terça — pergunta formal do nome.",
    reviewDayId: "tue",
  },
  {
    id: "w1-enchante",
    prompt: "Um homem diz “prazer em conhecer”. Escreva a palavra.",
    accept: ["enchanté"],
    answerLabel: "Enchanté",
    review: "Terça — enchanté (homem) / enchantée (mulher).",
    reviewDayId: "tue",
  },
  {
    id: "w1-svp",
    prompt: "No café ou no trabalho, como se diz “por favor”?",
    accept: ["s'il vous plaît"],
    answerLabel: "S'il vous plaît",
    review: "Quarta — s'il vous plaît (formal).",
    reviewDayId: "wed",
  },
  {
    id: "w1-de-rien",
    prompt: "Como se diz “de nada”?",
    accept: ["de rien"],
    answerLabel: "De rien",
    review: "Quarta — de rien.",
    reviewDayId: "wed",
  },
  {
    id: "w1-aujourdhui",
    prompt: "Como se diz “hoje”?",
    accept: ["aujourd'hui"],
    answerLabel: "Aujourd'hui",
    review: "Sábado — aujourd'hui.",
    reviewDayId: "sat",
  },
  {
    id: "w1-demain",
    prompt: "Como se diz “amanhã”?",
    accept: ["demain"],
    answerLabel: "Demain",
    review: "Sexta e sábado — demain / à demain.",
    reviewDayId: "sat",
  },
  {
    id: "w1-sept",
    prompt: "Escreva o número 7 em francês.",
    accept: ["sept"],
    answerLabel: "Sept",
    review: "Quinta — números (sept = 7).",
    reviewDayId: "thu",
  },
  {
    id: "w1-huit",
    prompt: "Escreva o número 8 em francês.",
    accept: ["huit"],
    answerLabel: "Huit",
    review: "Quinta — números (huit = 8).",
    reviewDayId: "thu",
  },
  {
    id: "w1-dix",
    prompt: "Escreva o número 10 em francês.",
    accept: ["dix"],
    answerLabel: "Dix",
    review: "Quinta — números (dix = 10). O final soa como s.",
    reviewDayId: "thu",
  },
  {
    id: "w1-cafe",
    prompt: "Peça um café, com educação (formal).",
    accept: ["un café, s'il vous plaît", "un café s'il vous plaît"],
    answerLabel: "Un café, s'il vous plaît.",
    review: "Quarta — pedido educado.",
    reviewDayId: "wed",
  },
];

export function examForWeek(week: number): ExamItem[] | null {
  if (week === 1) return week01Exam;
  return null;
}
