import { describe, it, expect } from "vitest";
import { ADMISSION_FEE, ADMISSION_TREASURER, ADMISSION_PHONE, admissionSchema, canManageAdmissions, canConfirmAdmissionPayment } from "./admission-rules";

const valid = { first_name: "Awa", last_name: "Diop", birth_date: "1990-01-01", phone: "77 123 45 67", address: "Médina", city: "Dakar", profession: "Chauffeur", experience: "3 ans", license_number: "PER-01", license_expiry: "2028-01-01", owns_vehicle: false };
describe("Règles d’adhésion", () => {
  it("fixe les frais à 5 000 FCFA", () => { expect(ADMISSION_FEE).toBe(5000); });
  it("désigne Waly FAYE comme destinataire des frais", () => { expect(ADMISSION_TREASURER).toBe("Waly FAYE"); });
  it("utilise le numéro officiel de réception des frais", () => { expect(ADMISSION_PHONE.replace(/\s/g, "")).toBe("+221771370773"); });
  it("permet de soumettre sans email, motivation, déclaration ou documents", () => { expect(admissionSchema.parse(valid)).toMatchObject({ email: "", phone: "+221771234567" }); });
  it("refuse un statut candidat envoyé au serveur", () => { expect(admissionSchema.safeParse({ ...valid, status: "acceptee" }).success).toBe(false); });
  it("ne donne jamais les décisions aux candidats", () => { expect(canManageAdmissions(["chauffeur"])).toBe(false); expect(canManageAdmissions(["secretaire"])).toBe(true); });
  it("ne donne jamais la confirmation des frais aux candidats", () => { expect(canConfirmAdmissionPayment(["chauffeur"])).toBe(false); expect(canConfirmAdmissionPayment(["tresorier"])).toBe(true); });
  it("exige uniquement le type du véhicule lorsqu’il est déclaré", () => { expect(admissionSchema.safeParse({ ...valid, owns_vehicle: true }).success).toBe(false); expect(admissionSchema.parse({ ...valid, owns_vehicle: true, vehicle_type: "Berline" }).vehicle_type).toBe("Berline"); });
});