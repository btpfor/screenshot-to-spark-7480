import { z } from "zod";

export const ADMISSION_FEE = 5000;
export const ADMISSION_TREASURER = "Waly FAYE";
export const ADMISSION_PHONE = "+221 77 137 07 73";
export const ADMISSION_API = "https://gie-vipbg-api.sheikhmbaake.workers.dev";
export const admissionStatuses = ["attente", "examen", "incomplet", "acceptee", "refusee"] as const;
export const admissionLabels: Record<AdmissionStatus, string> = {
  attente: "En attente", examen: "En cours d’examen", incomplet: "Dossier incomplet", acceptee: "Acceptée", refusee: "Refusée",
};
export type AdmissionStatus = typeof admissionStatuses[number];
export const ADMISSION_MANAGERS = ["super_admin", "president", "secretaire", "resp_chauffeurs"];
export const ADMISSION_FINANCE = ["super_admin", "president", "tresorier"];
export const canManageAdmissions = (roles: string[]) => roles.some(role => ADMISSION_MANAGERS.includes(role));
export const canConfirmAdmissionPayment = (roles: string[]) => roles.some(role => ADMISSION_FINANCE.includes(role));

export function normalizeAdmissionPhone(value: string): string {
  const clean = value.replace(/[\s().-]/g, "").replace(/^00221/, "+221");
  return /^[37]\d{8}$/.test(clean) ? `+221${clean}` : clean;
}
const calendarDate = z.string().refine(value => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}, "Renseignez une date valide.");
const requiredText = (max: number) => z.string().trim().min(1, "Ce champ est obligatoire.").max(max, `Maximum ${max} caractères.`);
export const admissionSchema = z.object({
  first_name: requiredText(100), last_name: requiredText(100),
  birth_date: calendarDate.refine(value => value <= new Date().toISOString().slice(0, 10), "La naissance ne peut pas être dans le futur."),
  phone: z.string().max(30).transform(normalizeAdmissionPhone).refine(value => /^\+221[37]\d{8}$/.test(value), "Renseignez un numéro sénégalais valide (9 chiffres)."),
  email: z.union([z.string().trim().email("Adresse email invalide.").max(254), z.literal("")]).default(""),
  address: requiredText(250), city: requiredText(100), profession: requiredText(100), experience: requiredText(250),
  license_number: requiredText(80), license_expiry: calendarDate,
  owns_vehicle: z.boolean(), vehicle_type: z.string().trim().max(100).default(""),
}).strict().superRefine((data, ctx) => {
  if (data.owns_vehicle && !data.vehicle_type) ctx.addIssue({ code: "custom", path: ["vehicle_type"], message: "Précisez le type de véhicule." });
}).transform(data => ({ ...data, email: data.email.toLowerCase(), vehicle_type: data.owns_vehicle ? data.vehicle_type : "" }));
export type AdmissionInput = z.infer<typeof admissionSchema>;
export const admissionRecordSchema = z.object({
  id: z.string(), first_name: z.string(), last_name: z.string(), birth_date: z.string(), phone: z.string(),
  email: z.string().nullable(), address: z.string(), city: z.string(), profession: z.string(), experience: z.string(),
  license_number: z.string(), license_expiry: z.string(), owns_vehicle: z.number(), vehicle_type: z.string().nullable(),
  status: z.enum(admissionStatuses), admin_note: z.string(), refusal_reason: z.string(),
  payment_status: z.enum(["non_confirme", "confirme"]), payment_note: z.string(), payment_confirmed_at: z.string().nullable(),
  payment_confirmed_by: z.string().nullable(), member_id: z.string().nullable(), processed_by: z.string().nullable(),
  processed_at: z.string().nullable(), submitted_at: z.string(), updated_at: z.string(), version: z.number(),
  matricule: z.string().nullable().optional(),
});
export type AdmissionRecord = z.infer<typeof admissionRecordSchema>;