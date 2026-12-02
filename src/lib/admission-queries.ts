import { queryOptions } from "@tanstack/react-query";
import { AdmissionApiError, admissionRequest, admissionCapabilitiesSchema, workerSessionSchema, admissionListSchema } from "./admission-api";
import { canManageAdmissions, canConfirmAdmissionPayment } from "./admission-rules";

export interface AdmissionFilters { q?: string; status?: string; from?: string; to?: string; page?: number }
export const admissionAvailabilityQuery = queryOptions({
  queryKey: ["admission-availability"], retry: false, staleTime: 30000,
  queryFn: async () => {
    try {
      const result = await admissionRequest("/api/adhesions/capabilities", admissionCapabilitiesSchema);
      return { available: result.enabled, error: "" };
    } catch (err) { return { available: false, error: err instanceof Error ? err.message : "Service indisponible." }; }
  },
});
export const admissionSessionQuery = queryOptions({
  queryKey: ["admission-worker-session"], retry: false, staleTime: 0,
  queryFn: async () => {
    try {
      await admissionRequest("/api/adhesions/capabilities", admissionCapabilitiesSchema);
      try {
        const session = await admissionRequest("/api/auth/me", workerSessionSchema);
        return { available: true, session, error: "" };
      } catch (err) {
        if (err instanceof AdmissionApiError && err.status === 401) return { available: true, session: null, error: "" };
        throw err;
      }
    } catch (err) { return { available: false, session: null, error: err instanceof Error ? err.message : "Service indisponible." }; }
  },
});
export function admissionListQuery(filters: AdmissionFilters) {
  const query = new URLSearchParams();
  for (const [k, v] of Object.entries(filters)) if (v) query.set(k, String(v));
  return queryOptions({ queryKey: ["admission-list", filters], retry: false,
    queryFn: () => admissionRequest(`/api/adhesions?${query}`, admissionListSchema),
  });
}
export const mayReadAdmissions = (roles: string[]) => canManageAdmissions(roles) || canConfirmAdmissionPayment(roles);