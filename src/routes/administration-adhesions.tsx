import { createFileRoute } from "@tanstack/react-router";
import { AdmissionAdmin } from "@/components/AdmissionAdmin";
import { admissionSessionQuery, admissionListQuery, mayReadAdmissions } from "@/lib/admission-queries";
import type { AdmissionFilters } from "@/lib/admission-queries";

export const Route = createFileRoute("/administration-adhesions")({
  // The existing Worker session is browser-owned and never forwarded through
  // Lovable Auth. This module does not switch authentication for other pages.
  ssr: false,
  validateSearch: (search: Record<string, unknown>): AdmissionFilters => ({
    q: typeof search["q"] === "string" ? search["q"].slice(0, 80) : "",
    status: typeof search["status"] === "string" ? search["status"] : "",
    from: typeof search["from"] === "string" ? search["from"] : "",
    to: typeof search["to"] === "string" ? search["to"] : "",
    page: Math.max(1, Math.min(10000, Math.floor(Number(search["page"]) || 1))),
  }),
  loaderDeps: ({ search }) => search,
  loader: async ({ context, deps }) => {
    const state = await context.queryClient.ensureQueryData(admissionSessionQuery);
    if (state.session && !state.session.must_change_password && mayReadAdmissions(state.session.user.roles)) await context.queryClient.ensureQueryData(admissionListQuery(deps));
  },
  head: () => ({ meta: [
    { title: "Demandes d’adhésion — Administration du GIE VIP BOK GUIS GUIS" },
    { name: "description", content: "Examen administratif sécurisé des demandes d’adhésion et suivi des frais du GIE." },
    { property: "og:title", content: "Administration des adhésions — GIE VIP BOK GUIS GUIS" },
    { property: "og:description", content: "Espace réservé aux responsables autorisés du GIE." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" },
  ] }),
  errorComponent: ({ error }) => <p role="alert" className="p-6 text-destructive">{error instanceof Error ? error.message : "Service indisponible."}</p>,
  notFoundComponent: () => <p className="p-6">Page introuvable.</p>,
  component: AdministrationAdhesions,
});
function AdministrationAdhesions() {
  const filters = Route.useSearch(), navigate = Route.useNavigate();
  return <AdmissionAdmin filters={filters} update={next => { void navigate({ search: next, replace: true }); }} />;
}