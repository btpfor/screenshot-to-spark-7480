import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { build } from "esbuild";
import { Miniflare } from "miniflare";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const origin = "https://screenshot-to-spark-7480.lovable.app";
const root = resolve("external-api-corrections");
let mf: Miniflare;
let db: Awaited<ReturnType<Miniflare["getD1Database"]>>;
let adminCookie = "";
let memberCookie = "";
let memberId = "";
let initialHash = "";
const localPassword = `Local-${crypto.randomUUID()}`;

async function call(path: string, body?: unknown, cookie = adminCookie, method?: string) {
  const headers = new Headers({ Origin: origin });
  if (cookie) headers.set("Cookie", cookie);
  if (body !== undefined) headers.set("Content-Type", "application/json");
  return mf.dispatchFetch(`https://local-api.invalid${path}`, {
    method: method ?? (body === undefined ? "GET" : "POST"),
    headers,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

beforeAll(async () => {
  const source = readFileSync(resolve(root, "src/index.ts"), "utf8");
  const compiled = await build({ stdin: { contents: source, loader: "ts", resolveDir: resolve(root, "src") }, bundle: true, write: false, format: "esm", platform: "browser", target: "es2022" });
  const script = compiled.outputFiles?.[0]?.text;
  if (!script) throw new Error("Compilation Worker absente.");
  mf = new Miniflare({
    // Local workerd supports dates through August; production configuration
    // is left unchanged. Recheck the actual date before external activation.
    modules: true, script, compatibilityDate: "2026-08-06",
    d1Databases: ["DB"], r2Buckets: ["FILES"],
    bindings: { ALLOWED_ORIGINS: "https://www.vipbgtransport.com", CNI_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64") },
  });
  db = await mf.getD1Database("DB");
  for (const file of ["tests/0001_init.sql", "tests/0002_full_schema.sql"]) {
    await db.exec(readFileSync(resolve(root, file), "utf8").replace(/--[^\n]*/g, "").replace(/\s+/g, " "));
  }
  // Synthetic local account only. No production account or secret is used.
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(localPassword), "PBKDF2", false, ["deriveBits"]);
  const hash = await crypto.subtle.deriveBits({ name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" }, key, 256);
  initialHash = `pbkdf2$100000$${Buffer.from(salt).toString("hex")}$${Buffer.from(hash).toString("hex")}`;
  await db.prepare("INSERT INTO users(id, login_identifier, password_hash, role, must_change_password) VALUES ('local-admin','local-admin@test.invalid',?,'super_admin',0)").bind(initialHash).run();
  await db.prepare("INSERT INTO user_roles(id,user_id,role) VALUES ('local-role','local-admin','super_admin')").run();
  await db.prepare("INSERT INTO members(id,matricule,first_name,last_name,phone) VALUES ('legacy','vipbgg-656','Ancien','Membre','770000000')").run();
  // D1 exec expects one statement per line; preserve trigger as a single line.
  const migration = readFileSync(resolve(root, "sql/0003_preparation.sql"), "utf8").replace(/--[^\n]*/g, "");
  const triggerStart = migration.indexOf("CREATE TRIGGER");
  const statements = migration.slice(0, triggerStart).split(";").map(s => s.trim()).filter(Boolean);
  for (const statement of statements) await db.prepare(statement).run();
  for (const trigger of migration.slice(triggerStart).split("END;").map(s => s.trim()).filter(Boolean)) {
    await db.prepare(`${trigger}\nEND;`).run();
  }
  for (const statement of readFileSync(resolve(root, "sql/0004_admission_requests.sql"), "utf8").replace(/--[^\n]*/g, "").split(";").map(s => s.trim()).filter(Boolean)) {
    await db.prepare(statement).run();
  }
  const response = await call("/api/auth/login", { login_identifier: "local-admin@test.invalid", password: localPassword }, "");
  expect(response.status).toBe(200);
  adminCookie = response.headers.get("set-cookie")?.split(";")[0] ?? "";
});

afterAll(async () => { await mf?.dispose(); });

describe("Corrections Worker — D1/R2 entièrement locaux", () => {
  it("autorise le domaine Lovable publié et conserve le domaine officiel", async () => {
    for (const allowed of [origin, "https://www.vipbgtransport.com"]) {
      const response = await mf.dispatchFetch("https://local-api.invalid/api/auth/login", { method: "OPTIONS", headers: { Origin: allowed } });
      expect(response.headers.get("Access-Control-Allow-Origin")).toBe(allowed);
      expect(response.headers.get("Access-Control-Allow-Credentials")).toBe("true");
    }
  });

  it("ne reflète pas une origine inconnue et refuse ses écritures", async () => {
    const response = await mf.dispatchFetch("https://local-api.invalid/api/auth/login", { method: "POST", headers: { Origin: "https://attacker.invalid", "Content-Type": "application/json" }, body: "{}" });
    expect(response.status).toBe(403);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBeNull();
  });

  it("lit la session existante par cookie sans changer le hachage administrateur", async () => {
    const response = await call("/api/auth/me");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({ authenticated: true, user: { roles: ["super_admin"] } });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await db.prepare("SELECT password_hash FROM users WHERE id='local-admin'").first("password_hash")).toBe(initialHash);
  });

  it("crée VIPBGG-657 sans date ni véhicule et conserve vipbgg-656", async () => {
    const response = await call("/api/membres", { first_name: "Awa", last_name: "Diop", phone: "771234567", cni_number: "CNI123456", password: "482916", platform: "Heetch", vehicle: { plate: "IGNORE" } });
    expect(response.status).toBe(201);
    const result = await response.json() as { matricule: string; password: string; membre: { id: string } };
    expect(result.matricule).toBe("VIPBGG-657");
    expect(result.password).toBe("482916");
    memberId = result.membre.id;
    expect(await db.prepare("SELECT matricule FROM members WHERE id='legacy'").first("matricule")).toBe("vipbgg-656");
    expect(await db.prepare("SELECT COUNT(*) AS n FROM vehicles").first("n")).toBe(0);
    expect(await db.prepare("SELECT join_date FROM members WHERE id=?").bind(memberId).first("join_date")).toBe(new Date().toISOString().slice(0, 10));
    expect(await db.prepare("SELECT platform FROM members WHERE id=?").bind(memberId).first("platform")).toBe("Heetch");
  });

  it("refuse la CNI déjà enregistrée sans nouveau compte", async () => {
    const before = await db.prepare("SELECT COUNT(*) AS n FROM users").first("n");
    const response = await call("/api/membres", { first_name: "Autre", last_name: "Membre", phone: "779999999", cni_number: "cni123456" });
    expect(response.status).toBe(409);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM users").first("n")).toBe(before);
  });

  it("exige six chiffres pour le provisoire fourni", async () => {
    const response = await call("/api/membres", { first_name: "Test", last_name: "Membre", phone: "778888888", password: "12345" });
    expect(response.status).toBe(400);
  });

  it("rend inactif compatible avec le CHECK historique sans suppression", async () => {
    const response = await call("/api/membres/compte", { action: "set_status", driverId: memberId, status: "inactif", account: "actif" });
    expect(response.status).toBe(200);
    const list = await call("/api/membres");
    const data = await list.json() as { membres: { id: string; status: string }[] };
    expect(data.membres.find(m => m.id === memberId)?.status).toBe("inactif");
    await call("/api/membres/compte", { action: "set_status", driverId: memberId, status: "actif", account: "actif" });
  });

  it("bloque le métier avant changement initial, puis accepte six caractères et révoque les autres sessions", async () => {
    const login = await call("/api/auth/login", { matricule: "VIPBGG-657", password: "482916" }, "");
    memberCookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
    const second = await call("/api/auth/login", { matricule: "VIPBGG-657", password: "482916" }, "");
    const secondCookie = second.headers.get("set-cookie")?.split(";")[0] ?? "";
    const blocked = await call("/api/public/membres/dossier", { action: "load" }, memberCookie);
    expect(blocked.status).toBe(403);
    expect(await blocked.json()).toMatchObject({ code: "PASSWORD_CHANGE_REQUIRED" });
    const change = await call("/api/auth/change-password", { current_password: "482916", new_password: "New@12" }, memberCookie);
    expect(change.status).toBe(200);
    expect((await call("/api/auth/me", undefined, secondCookie)).status).toBe(401);
    expect((await call("/api/public/membres/dossier", { action: "load" }, memberCookie)).status).toBe(200);
  });

  it("cache les paramètres administratifs aux membres", async () => {
    await db.prepare("INSERT INTO membership_settings(id,loss_instructions,photo_height_mm,photo_width_mm,signature_path,stamp_path,terms) VALUES(1,'privé',45,35,'institution/signature.png','institution/cachet.png','privé')").run();
    const response = await call("/api/public/membres/dossier", { action: "load" }, memberCookie);
    const data = await response.json() as { settings: Record<string, unknown> };
    expect(data.settings).toEqual({ photo_width_mm: 35, photo_height_mm: 45 });
  });

  it("déconnecte la session courante", async () => {
    expect((await call("/api/auth/logout", {}, memberCookie)).status).toBe(200);
    expect((await call("/api/auth/me", undefined, memberCookie)).status).toBe(401);
  });

  it("importe le CSV sans véhicule et exporte sans secrets", async () => {
    const response = await call("/api/membres/import", { rows: [{ first_name: "CSV", last_name: "Membre", phone: "775555555", platform: "Yango" }] });
    expect(response.status).toBe(200);
    const results = await response.json() as { ok: boolean; matricule: string; password: string }[];
    expect(results[0]).toMatchObject({ ok: true, matricule: "VIPBGG-658" });
    expect(results[0]?.password).toMatch(/^\d{6}$/);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM vehicles").first("n")).toBe(0);
    const csv = await call("/api/membres/export");
    expect(csv.status).toBe(200);
    const output = await csv.text();
    expect(output).toContain("VIPBGG-658");
    expect(output).not.toContain("cni");
    expect(output).not.toContain("password");
  });

  it("conserve le dernier super administrateur lors d'une modification des rôles", async () => {
    const response = await call("/api/users/local-admin/roles", { roles: ["chauffeur"] }, adminCookie, "PATCH");
    expect(response.status).toBe(409);
    expect(await db.prepare("SELECT role FROM user_roles WHERE user_id='local-admin'").first("role")).toBe("super_admin");
    expect(await db.prepare("SELECT password_hash FROM users WHERE id='local-admin'").first("password_hash")).toBe(initialHash);
  });

  it("crée un personnel avec un rôle historique sans violer users.role", async () => {
    const response = await call("/api/users", { email: "local-finance@test.invalid", full_name: "Test local", roles: ["tresorier"] });
    expect(response.status).toBe(201);
    const result = await response.json() as { id: string; password: string };
    expect(result.password).toMatch(/^\d{6}$/);
    expect(await db.prepare("SELECT role FROM user_roles WHERE user_id=?").bind(result.id).first("role")).toBe("tresorier");
    expect(await db.prepare("SELECT role FROM users WHERE id=?").bind(result.id).first("role")).toBe("member");
  });

  it("gère transaction et véhicule comme opérations indépendantes avec journal", async () => {
    const transaction = await call("/api/transactions", { amount: 5000, kind: "cotisation", paid_at: "2026-11-22", payment_method: "especes", receipt_number: "LOCAL-001", status: "paye", driver_id: memberId });
    expect(transaction.status).toBe(201);
    const vehicle = await call("/api/vehicles", { brand: "Test", model: "Local", plate: "LOCAL-001", status: "en_circulation" });
    expect(vehicle.status).toBe(201);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM transactions").first("n")).toBe(1);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM vehicles").first("n")).toBe(1);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE action='vehicles_created'").first("n")).toBe(1);
  });

  it("sert un document R2 privé uniquement après contrôle du propriétaire ou du responsable", async () => {
    const files = await mf.getR2Bucket("FILES");
    await files.put(`${memberId}/local.pdf`, "Document local", { httpMetadata: { contentType: "application/pdf" } });
    await db.prepare("INSERT INTO member_documents(id,driver_id,file_name,kind,path) VALUES('local-doc',?,'local.pdf','identity',?)").bind(memberId,`${memberId}/local.pdf`).run();
    const response = await call("/api/documents/local-doc/content");
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("no-store");
    expect(await response.text()).toBe("Document local");
    const unauthorized = await call("/api/documents/local-doc/content", undefined, "");
    expect(unauthorized.status).toBe(401);
  });

  it("alloue des matricules distincts lorsque les créations sont concurrentes", async () => {
    const responses = await Promise.all([0, 1, 2].map(index => call("/api/membres", { first_name: "Concurrent", last_name: String(index), phone: `77333333${index}` })));
    const identifiers: string[] = [];
    for (const response of responses) {
      expect(response.status).toBe(201);
      const result = await response.json() as { matricule: string };
      identifiers.push(result.matricule);
    }
    expect(new Set(identifiers).size).toBe(3);
    expect(await db.prepare("SELECT matricule FROM members WHERE id='legacy'").first("matricule")).toBe("vipbgg-656");
  });
});
describe("Adhésion en ligne — décisions réservées aux administrateurs", () => {
  const applicant = { first_name: "Moussa", last_name: "Sarr", birth_date: "1990-05-04", phone: "77 444 55 66", email: "", address: "Parcelles", city: "Dakar",
    profession: "Chauffeur", experience: "5 ans", license_number: "P-1", license_expiry: "2028-01-01", owns_vehicle: false, vehicle_type: "" };
  let id = "";
  const load = async () => (await (await call(`/api/adhesions/${id}`)).json() as { request: { version: number; status: string; member_id: string | null; matricule: string | null } }).request;

  it("enregistre la demande publique en attente sans compte ni matricule", async () => {
    const counter = await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number");
    const users = await db.prepare("SELECT COUNT(*) AS n FROM users").first("n");
    const response = await call("/api/public/adhesions", { ...applicant, status: "acceptee" }, "");
    expect(response.status).toBe(400);
    const ok = await call("/api/public/adhesions", applicant, "");
    expect(ok.status).toBe(201);
    id = String(await db.prepare("SELECT id FROM admission_requests WHERE phone='+221774445566'").first("id"));
    expect(await db.prepare("SELECT status FROM admission_requests WHERE id=?").bind(id).first("status")).toBe("attente");
    expect(await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number")).toBe(counter);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM users").first("n")).toBe(users);
    expect((await call("/api/public/adhesions", applicant, "")).status).toBe(409);
  });

  it("refuse la consultation et les décisions sans session administrative", async () => {
    expect((await call("/api/adhesions", undefined, "")).status).toBe(401);
    expect((await call(`/api/adhesions/${id}/action`, { action: "accept", version: 0 }, "")).status).toBe(401);
    expect((await call(`/api/adhesions/${id}/action`, { action: "status", status: "acceptee", version: 0 })).status).toBe(400);
  });

  it("confirme le paiement séparément de l'admission", async () => {
    const r = await load();
    expect((await call(`/api/adhesions/${id}/action`, { action: "payment", confirmed: true, note: "Reçu", version: r.version })).status).toBe(200);
    const after = await load();
    expect(after.status).toBe("attente");
    expect(await db.prepare("SELECT payment_confirmed_by FROM admission_requests WHERE id=?").bind(id).first("payment_confirmed_by")).toBe("local-admin");
  });

  it("accepte une seule fois sous concurrence et attribue le matricule suivant", async () => {
    const counter = Number(await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number"));
    const { version } = await load();
    const results = await Promise.all([0, 1].map(() => call(`/api/adhesions/${id}/action`, { action: "accept", version })));
    expect(results.map(r => r.status).sort()).toEqual([200, 409]);
    const after = await load();
    expect(after.status).toBe("acceptee");
    expect(after.matricule).toBe(`VIPBGG-${counter + 1}`);
    expect(await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number")).toBe(counter + 1);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id=? AND action='admission_accepted'").bind(id).first("n")).toBe(1);
  });

  it("refuse avec motif en conservant le dossier", async () => {
    await call("/api/public/adhesions", { ...applicant, phone: "781112233" }, "");
    id = String(await db.prepare("SELECT id FROM admission_requests WHERE phone='+221781112233'").first("id"));
    const { version } = await load();
    expect((await call(`/api/adhesions/${id}/action`, { action: "reject", reason: "", version })).status).toBe(400);
    expect((await call(`/api/adhesions/${id}/action`, { action: "reject", reason: "Permis expiré", version })).status).toBe(200);
    expect(await db.prepare("SELECT refusal_reason FROM admission_requests WHERE id=?").bind(id).first("refusal_reason")).toBe("Permis expiré");
  });

  it("filtre les demandes acceptées par nom, téléphone et date sans colonne ambiguë", async () => {
    const response = await call("/api/adhesions?status=acceptee&q=Moussa&from=2020-01-01&to=2099-12-31");
    expect(response.status).toBe(200);
    const body = await response.json() as { total: number; requests: { status: string; conversion_token?: string }[] };
    expect(body.total).toBe(1);
    expect(body.requests[0]?.status).toBe("acceptee");
    expect(body.requests[0]?.conversion_token).toBeUndefined();
  });

  it("un chauffeur connecté ne lit ni décide ni confirme les frais", async () => {
    const created = await call("/api/membres", { first_name: "Sécurité", last_name: "Locale", phone: "778881122", password: "561829" });
    const member = await created.json() as { matricule: string };
    const login = await call("/api/auth/login", { matricule: member.matricule, password: "561829" }, "");
    const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
    expect((await call("/api/auth/change-password", { current_password: "561829", new_password: "Local-secure" }, cookie)).status).toBe(200);
    expect((await call("/api/adhesions", undefined, cookie)).status).toBe(403);
    expect((await call(`/api/adhesions/${id}`, undefined, cookie)).status).toBe(403);
    expect((await call(`/api/adhesions/${id}/action`, { action: "payment", confirmed: true, note: "", version: 1 }, cookie)).status).toBe(403);
    expect((await call(`/api/adhesions/${id}/action`, { action: "accept", version: 1 }, cookie)).status).toBe(403);
  });

  it("le trésorier confirme les frais sans pouvoir accepter le candidat", async () => {
    await db.prepare("INSERT INTO users(id,login_identifier,password_hash,role,must_change_password) VALUES('admission-finance','finance@test.invalid',?,'member',0)").bind(initialHash).run();
    await db.prepare("INSERT INTO user_roles(id,user_id,role) VALUES('admission-finance-role','admission-finance','tresorier')").run();
    const login = await call("/api/auth/login", { login_identifier: "finance@test.invalid", password: localPassword }, "");
    const cookie = login.headers.get("set-cookie")?.split(";")[0] ?? "";
    await call("/api/public/adhesions", { ...applicant, phone: "781212121" }, "");
    const fid = String(await db.prepare("SELECT id FROM admission_requests WHERE phone='+221781212121'").first("id"));
    expect((await call(`/api/adhesions/${fid}/action`, { action: "payment", confirmed: true, note: "", version: 0 }, cookie)).status).toBe(200);
    expect((await call(`/api/adhesions/${fid}/action`, { action: "accept", version: 1 }, cookie)).status).toBe(403);
    expect(await db.prepare("SELECT status FROM admission_requests WHERE id=?").bind(fid).first("status")).toBe("attente");
  });

  it("annule entièrement une acceptation si une insertion échoue", async () => {
    const aid = crypto.randomUUID();
    await db.prepare(`INSERT INTO admission_requests(id,first_name,last_name,birth_date,phone,address,city,profession,experience,license_number,license_expiry,owns_vehicle)
      VALUES(?, 'Rollback','Local','1990-01-01','+221779112233','Dakar','Dakar','Chauffeur','5 ans','PER','2028-01-01',0)`).bind(aid).run();
    const counter = await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number");
    const users = await db.prepare("SELECT COUNT(*) AS n FROM users").first("n");
    await db.prepare("CREATE TRIGGER local_admission_failure BEFORE INSERT ON member_dossiers WHEN NEW.first_name='Rollback' BEGIN SELECT RAISE(ABORT,'Local test'); END").run();
    expect((await call(`/api/adhesions/${aid}/action`, { action: "accept", version: 0 })).status).toBe(409);
    expect(await db.prepare("SELECT last_number FROM membership_identifier_counter").first("last_number")).toBe(counter);
    expect(await db.prepare("SELECT COUNT(*) AS n FROM users").first("n")).toBe(users);
    expect(await db.prepare("SELECT status FROM admission_requests WHERE id=?").bind(aid).first("status")).toBe("attente");
    expect(await db.prepare("SELECT COUNT(*) AS n FROM audit_logs WHERE entity_id=? AND action='admission_accepted'").bind(aid).first("n")).toBe(0);
  });

  it("une décision concurrente acceptation/refus ne crée pas de membre orphelin", async () => {
    const aid = crypto.randomUUID();
    await db.prepare(`INSERT INTO admission_requests(id,first_name,last_name,birth_date,phone,address,city,profession,experience,license_number,license_expiry,owns_vehicle)
      VALUES(?, 'Concurrence','Local','1990-01-01','+221779223344','Dakar','Dakar','Chauffeur','5 ans','PER','2028-01-01',0)`).bind(aid).run();
    const responses = await Promise.all([call(`/api/adhesions/${aid}/action`, { action: "accept", version: 0 }), call(`/api/adhesions/${aid}/action`, { action: "reject", reason: "Test local", version: 0 })]);
    expect(responses.map(r => r.status).sort()).toEqual([200, 409]);
    const row = await db.prepare("SELECT status,member_id FROM admission_requests WHERE id=?").bind(aid).first<{ status: string; member_id: string | null }>();
    const count = await db.prepare("SELECT COUNT(*) AS n FROM members WHERE phone='+221779223344'").first("n");
    expect(count).toBe(row?.status === "acceptee" ? 1 : 0);
    expect(row?.status === "refusee" ? row.member_id : !!row?.member_id).toBe(row?.status === "refusee" ? null : true);
  });

  it("refuse les soumissions abusives et les dates impossibles", async () => {
    expect((await call("/api/public/adhesions", { ...applicant, birth_date: "1990-02-30" }, "")).status).toBe(400);
    const statuses: number[] = [];
    for (let index = 0; index < 7; index++) statuses.push((await call("/api/public/adhesions", { ...applicant, phone: `78131313${index}` }, "")).status);
    expect(statuses).toContain(429);
    expect(statuses.filter(status => status === 201).length).toBeLessThanOrEqual(5);
  });
});
