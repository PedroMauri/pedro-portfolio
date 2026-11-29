/** In-page French course — áudio contínuo do dia (PT explica + FR ensina). */

export type CourseDayId =
  | "mon"
  | "tue"
  | "wed"
  | "thu"
  | "fri"
  | "sat"
  | "sun";

export type ScriptLine = {
  /** pt = explicação em português do Brasil; fr = francês para ouvir/repetir */
  lang: "pt" | "fr";
  text: string;
};

export type VocabItem = {
  fr: string;
  pt: string;
};

export type QuizItem = {
  id: string;
  prompt: string;
  options: string[];
  correctIndex: number;
  explain?: string;
};

export type CourseDay = {
  id: CourseDayId;
  label: string;
  title: string;
  focus: string;
  minutes: string;
  /** Um único áudio do dia — play toca tudo em sequência */
  lessonAudio: ScriptLine[];
  vocab: VocabItem[];
  grammar: {
    title: string;
    points: string[];
  };
  writing: {
    title: string;
    prompt: string;
    example?: string;
  };
  quiz: QuizItem[];
};

export type WeekExamItem = {
  id: string;
  /** Instruction in Portuguese. The answer is typed in French. */
  prompt: string;
  /** Accepted French answers. Accents, case, and punctuation are ignored. */
  accept: string[];
  /** Pretty French form shown after grading. */
  answer: string;
  /** What to restudy when this item is missed. */
  review: string;
};

export type WeekExam = {
  title: string;
  /** Share of items required to pass, e.g. 0.75. */
  passRatio: number;
  items: WeekExamItem[];
};

export type CourseWeek = {
  week: number;
  phase: string;
  level: string;
  title: string;
  theme: string;
  goals: string[];
  checkpoint: string;
  days: CourseDay[];
  published: boolean;
  /** Typed end-of-week test. Grades written French, not multiple choice. */
  exam?: WeekExam;
};

export type WeekMeta = {
  week: number;
  title: string;
  theme: string;
  level: string;
  published: boolean;
};
