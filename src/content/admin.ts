export const ADMIN_STORAGE_KEY = "admin-hub-unlocked";

/** Client-side gate only (obscurity). Set VITE_ADMIN_PASSWORD in Vercel to override. */
export const ADMIN_PASSWORD = import.meta.env.VITE_ADMIN_PASSWORD?.trim() || "pedrodm123";

export const ADMIN_PATH = "/admin";
export const PRIVATE_PORTFOLIO_PATH = "/admin/private-portfolio";
export const FRENCH_STUDY_PATH = "/study/french";
export const IMMIGRATION_PATH = "/immigration";
export const DOCUMENTS_PATH = "/immigration/documents";
export const IELTS_ENGLISH_PATH = "/immigration/documents/ielts-english";
export const WES_PATH = "/immigration/documents/education/wes";
export const EXPRESS_ENTRY_PATH = "/immigration/express-entry";
export const AAIP_PATH = "/immigration/aaip";

export type AdminLink = {
  to: string;
  label: string;
  description: string;
  external?: boolean;
  comingSoon?: boolean;
  /** Full page load so middleware can serve the private game. */
  fullPage?: boolean;
};

/** Company-specific private shares (application materials). */
export const PRIVATE_PORTFOLIO_SHARES: AdminLink[] = [
  {
    to: "/share/kanopi",
    label: "Kanopi",
    description: "Contract Senior UX/UI Designer — written responses and process",
  },
];

/** Immigration program folders (Documents holds shared evidence). */
export const IMMIGRATION_FOLDERS: AdminLink[] = [
  {
    to: DOCUMENTS_PATH,
    label: "Documents",
    description: "Shared documents used across AAIP, Express Entry, and other processes",
  },
  {
    to: EXPRESS_ENTRY_PATH,
    label: "Express Entry",
    description: "Federal Express Entry notes and materials",
  },
  {
    to: AAIP_PATH,
    label: "AAIP",
    description: "Alberta Advantage Immigration Program notes and materials",
  },
];

export const ADMIN_LINKS: AdminLink[] = [
  {
    to: "/",
    label: "Portfolio",
    description: "Public product design portfolio",
  },
  {
    to: PRIVATE_PORTFOLIO_PATH,
    label: "Private portfolio",
    description: "Company-specific application shares",
  },
  {
    to: FRENCH_STUDY_PATH,
    label: "French",
    description: "Semanas 1 a 3 com áudio contínuo (tela bloqueada) e prova escrita",
  },
  {
    to: IMMIGRATION_PATH,
    label: "Immigration",
    description: "Private immigration notes and materials",
  },
  {
    to: "/admin/jogo/",
    label: "Jogo do Henry & Davi",
    description: "Private family game",
    fullPage: true,
  },
];
