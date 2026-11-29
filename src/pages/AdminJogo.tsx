import { Navigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { AdminBackLink } from "@/components/AdminBackLink";
import { ADMIN_PATH, ADMIN_STORAGE_KEY } from "@/content/admin";

/** Shown only when middleware is not proxying the private game host. */
export default function AdminJogo() {
  if (sessionStorage.getItem(ADMIN_STORAGE_KEY) !== "1") {
    return <Navigate to={ADMIN_PATH} replace />;
  }

  return (
    <section className="mx-auto max-w-2xl px-5 py-16 sm:px-8 sm:py-24">
      <Helmet>
        <title>Jogo do Henry &amp; Davi</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <AdminBackLink to={ADMIN_PATH} label="Back to admin" />
      <p className="text-sm font-medium uppercase tracking-[0.1em] text-accent-dark">Private</p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight text-foreground sm:text-5xl">
        Jogo do Henry &amp; Davi
      </h1>
      <p className="mt-4 max-w-xl text-lg leading-relaxed text-muted">
        On the deployed site this address opens the private game. If you still see this message, the
        game host is not connected yet. Admin remains available.
      </p>
    </section>
  );
}
