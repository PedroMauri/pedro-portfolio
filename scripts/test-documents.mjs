import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const registry = await import(pathToFileURL(join(root, "src/content/documentsRegistry.ts")).href);
const { searchDocuments, isDocExpired, DOCUMENTS_REGISTRY } = registry;

const today = new Date(2026, 11, 2, 12, 0, 0);

const docs = [
  {
    id: "henry-study",
    person: "henry",
    label: "Study permit — current",
    href: "/documents/people/henry/study-permit-current.pdf",
    kind: "status",
    expiresOn: "2026-11-17",
    note: "After Nov 2025 extension",
  },
  {
    id: "pedro-passport",
    person: "pedro",
    label: "Passport",
    href: "/documents/people/pedro/passport.pdf",
    kind: "identity",
  },
  {
    id: "caroline-wp",
    person: "caroline",
    label: "Work permit — current",
    href: "/documents/people/caroline/work-permit-current.pdf",
    kind: "status",
    expiresOn: "2027-06-01",
    note: "Family extension",
  },
  {
    id: "davi-cert",
    person: "davi",
    label: "Certidão de nascimento",
    href: "/documents/family/birth-certificate-davi.pdf",
    kind: "identity",
  },
];

assert.equal(isDocExpired(docs[0], today), true);
assert.equal(isDocExpired(docs[0], new Date(2026, 10, 17, 15, 0, 0)), false);
assert.equal(isDocExpired(docs[0], new Date(2026, 10, 18, 0, 0, 0)), true);
assert.equal(isDocExpired(docs[2], today), false);
assert.equal(isDocExpired({ ...docs[1], superseded: true }, today), true);

const expiredHenry = searchDocuments(docs, "expired henry", today);
assert.deepEqual(expiredHenry.map((doc) => doc.id), ["henry-study"]);

const stillByLabel = searchDocuments(docs, "study permit", today);
assert.equal(stillByLabel[0].id, "henry-study");

const outOfOrder = searchDocuments(docs, "passport pedro", today);
assert.deepEqual(outOfOrder.map((doc) => doc.id), ["pedro-passport"]);

const phraseMiss = searchDocuments(docs, "pedro passport", today);
assert.equal(phraseMiss.length, 1);

const accent = searchDocuments(docs, "certidao davi", today);
assert.deepEqual(accent.map((doc) => doc.id), ["davi-cert"]);

const withId = [
  ...docs,
  {
    id: "pedro-id",
    person: "pedro",
    label: "ID",
    href: "/documents/people/pedro/id-current.pdf",
    kind: "identity",
  },
];
const idOnly = searchDocuments(withId, "id", today);
assert.deepEqual(idOnly.map((doc) => doc.id), ["pedro-id"]);
const notEveryValid = searchDocuments(withId, "id", today);
assert.equal(notEveryValid.some((doc) => doc.id === "caroline-wp"), false);
assert.equal(searchDocuments(withId, "pedro id", today)[0].id, "pedro-id");

const pedroPassport = searchDocuments(DOCUMENTS_REGISTRY, "passaporte pedro");
assert.deepEqual(pedroPassport.map((doc) => doc.id), ["pedro-passport"]);
const passportFiles = searchDocuments(DOCUMENTS_REGISTRY, "passport.pdf");
assert.deepEqual(
  passportFiles.map((doc) => doc.id).sort(),
  ["caroline-passport", "davi-passport", "henry-passport", "pedro-passport"],
);
const daviBirth = searchDocuments(DOCUMENTS_REGISTRY, "certidao davi");
assert.deepEqual(daviBirth.map((doc) => doc.id), ["davi-birth"]);
const oab = searchDocuments(DOCUMENTS_REGISTRY, "oab caroline");
assert.deepEqual(oab.map((doc) => doc.id), ["caroline-oab"]);
assert.equal(searchDocuments(DOCUMENTS_REGISTRY, "id").some((doc) => doc.id === "caroline-wp"), false);

const validOnly = searchDocuments(docs, "valid caroline", today);
assert.deepEqual(validOnly.map((doc) => doc.id), ["caroline-wp"]);

const all = searchDocuments(docs, "   ", today);
assert.equal(all.at(-1)?.id, "henry-study");
assert.equal(all.length, docs.length);

console.log("document search tests passed");
