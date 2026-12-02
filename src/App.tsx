import { lazy, Suspense } from "react";
import { Analytics } from "@vercel/analytics/react";
import { Helmet } from "react-helmet-async";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useParams } from "react-router-dom";
import { ScrollToTop } from "@/components/ScrollToTop";
import { PageLayout } from "@/components/layout/PageLayout";
import { isMaintenanceDisabled, isMaintenanceExemptRoute } from "@/lib/maintenance-mode.mjs";
import Admin from "@/pages/Admin";
import Maintenance from "@/pages/Maintenance";
import NotFound from "@/pages/NotFound";
import AdminJogo from "@/pages/AdminJogo";

const About = lazy(() => import("@/pages/About"));
const Aaip = lazy(() => import("@/pages/Aaip"));
const CaseStudies = lazy(() => import("@/pages/CaseStudies"));
const CaseStudyPage = lazy(() => import("@/pages/CaseStudy"));
const Documents = lazy(() => import("@/pages/Documents"));
const DocumentCategoryPage = lazy(() => import("@/pages/DocumentCategoryPage"));
const DocumentPerson = lazy(() => import("@/pages/DocumentPerson"));
const Education = lazy(() => import("@/pages/Education"));
const FrenchStudy = lazy(() => import("@/pages/FrenchStudy"));
const Home = lazy(() => import("@/pages/Home"));
const IeltsEnglish = lazy(() => import("@/pages/IeltsEnglish"));
const Immigration = lazy(() => import("@/pages/Immigration"));
const ImmigrationFolder = lazy(() => import("@/pages/ImmigrationFolder"));
const KanopiShare = lazy(() => import("@/pages/KanopiShare"));
const Privacy = lazy(() => import("@/pages/Privacy"));
const PrivatePortfolio = lazy(() => import("@/pages/PrivatePortfolio"));
const Resume = lazy(() => import("@/pages/Resume"));
const Wes = lazy(() => import("@/pages/Wes"));
const WorkHistory = lazy(() => import("@/pages/WorkHistory"));

function RouteFallback() {
  return (
    <p className="px-5 py-16 text-sm text-muted" role="status">
      Loading…
    </p>
  );
}

function LegacyProjectsRedirect() {
  const { slug } = useParams();
  return <Navigate to={slug ? `/projects/${slug}` : "/projects"} replace />;
}

/** On unless VITE_MAINTENANCE_MODE is 0, false, off, or no. See docs/maintenance-mode.md. */
const maintenanceMode = !isMaintenanceDisabled(import.meta.env.VITE_MAINTENANCE_MODE);

function RoutedShell() {
  const { pathname } = useLocation();

  if (maintenanceMode && !isMaintenanceExemptRoute(pathname)) {
    return <Maintenance />;
  }

  return (
    <>
      <Helmet htmlAttributes={{ lang: "en" }} />
      <PageLayout>
        <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/projects" element={<CaseStudies />} />
          <Route path="/projects/:slug" element={<CaseStudyPage />} />
          <Route path="/about" element={<About />} />
          <Route path="/resume" element={<Resume />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/admin/private-portfolio" element={<PrivatePortfolio />} />
          <Route path="/admin/jogo" element={<AdminJogo />} />
          <Route path="/admin/jogo/*" element={<AdminJogo />} />
          <Route path="/share/kanopi" element={<KanopiShare />} />
          <Route path="/study/french" element={<FrenchStudy />} />
          <Route path="/immigration" element={<Immigration />} />
          <Route path="/immigration/aaip" element={<Aaip />} />
          <Route path="/immigration/documents" element={<Documents />} />
          <Route path="/immigration/documents/ielts-english" element={<IeltsEnglish />} />
          <Route path="/immigration/documents/education" element={<Education />} />
          <Route path="/immigration/documents/education/wes" element={<Wes />} />
          <Route path="/immigration/documents/wes" element={<Navigate to="/immigration/documents/education/wes" replace />} />
          <Route path="/immigration/documents/work-history" element={<WorkHistory />} />
          <Route path="/immigration/documents/person/:personId" element={<DocumentPerson />} />
          <Route
            path="/immigration/documents/references"
            element={<Navigate to="/immigration/documents/work-history" replace />}
          />
          <Route
            path="/immigration/documents/identity"
            element={<Navigate to="/immigration/documents/identity-family" replace />}
          />
          <Route
            path="/immigration/documents/family"
            element={<Navigate to="/immigration/documents/identity-family" replace />}
          />
          <Route path="/immigration/documents/:slug" element={<DocumentCategoryPage />} />
          <Route path="/immigration/:slug" element={<ImmigrationFolder />} />
          <Route path="/documents" element={<Navigate to="/immigration/documents" replace />} />
          <Route
            path="/documents/ielts-english"
            element={<Navigate to="/immigration/documents/ielts-english" replace />}
          />
          <Route path="/case-studies" element={<Navigate to="/projects" replace />} />
          <Route path="/case-studies/:slug" element={<LegacyProjectsRedirect />} />
          <Route path="/work" element={<Navigate to="/projects" replace />} />
          <Route path="/work/:slug" element={<LegacyProjectsRedirect />} />
          <Route path="/contact" element={<Navigate to="/#get-in-touch" replace />} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </Suspense>
      </PageLayout>
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ScrollToTop />
      <RoutedShell />
      <Analytics />
    </BrowserRouter>
  );
}
