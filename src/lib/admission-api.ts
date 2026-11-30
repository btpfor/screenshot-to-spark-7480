import { z } from "zod";
import { ADMISSION_API, admissionRecordSchema, admissionSchema } from "./admission-rules";
import type { AdmissionInput } from "./admission-rules";

export class AdmissionApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}
// Use the existing Worker's HttpOnly session, never a Lovable Auth token.
export async function admissionRequest<T>(path: string, schema: z.ZodType<T>, body?: unknown, method?: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${ADMISSION_API}${path}`, {
      credentials: "include", cache: "no-store", method: method ?? (body === undefined ? "GET" : "POST"),
      ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }),
    });
  } catch { throw new AdmissionApiError("Impossible de joindre le service d’adhésion. Vérifiez votre connexion et réessayez.", 0); }
  const payload: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = z.object({ error: z.string() }).safeParse(payload);
    throw new AdmissionApiError(response.status === 404 ? "Le service d’adhésion n’est pas encore activé." : error.success ? error.data.error : `Demande refusée (${response.status}).`, response.status);
  }
  return schema.parse(payload);
}
export const admissionCapabilitiesSchema = z.object({ enabled: z.boolean(), version: z.literal(1) });
export const workerSessionSchema = z.object({ authenticated: z.boolean(), must_change_password: z.boolean(), user: z.object({ id: z.string(), login_identifier: z.string(), roles: z.array(z.string()) }) });
export const admissionListSchema = z.object({ requests: z.array(admissionRecordSchema), total: z.number(), counts: z.record(z.number()), page: z.number(), page_size: z.number() });
export const admissionDetailSchema = z.object({ request: admissionRecordSchema, history: z.array(z.object({ id: z.string(), action: z.string(), created_at: z.string(), user_id: z.string().nullable(), actor_name: z.string().nullable(), details: z.string().nullable() })) });
export const admissionActionSchema = z.object({ success: z.literal(true), matricule: z.string().optional(), temporary_password: z.string().optional() });
export function submitAdmission(input: AdmissionInput) {
  return admissionRequest("/api/public/adhesions", z.object({ success: z.literal(true), status: z.literal("attente"), reference: z.string() }), admissionSchema.parse(input));
}