// Online admission requests. Public callers can only submit; every decision
// is authorized from the Worker session and roles, never from client status.
interface Session { user_id: string; roles: string[] }
export interface AdmissionContext {
  DB: D1Database;
  session: Session | null;
  json(data: unknown, status?: number): Response;
  password(): string;
  hashPassword(password: string): Promise<string>;
}
const managers = ["super_admin", "president", "secretaire", "resp_chauffeurs"];
const finance = ["super_admin", "president", "tresorier"];
const statuses = ["attente", "examen", "incomplet", "acceptee", "refusee"];
const open = ["attente", "examen", "incomplet"];
const has = (s: Session | null, allowed: string[]) => !!s && s.roles.some(r => allowed.includes(r));

function obj(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("Données invalides.");
  return value as Record<string, unknown>;
}
function str(value: unknown, label: string, max: number, required = true): string {
  if (value == null && !required) return "";
  if (typeof value !== "string") throw new Error(`${label} invalide.`);
  const out = value.trim();
  if ((required && !out) || out.length > max) throw new Error(`${label} invalide.`);
  return out;
}
function date(value: unknown, label: string): string {
  const v = str(value, label, 10), d = new Date(`${v}T00:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) throw new Error(`${label} invalide.`);
  return v;
}
export function normalizePhone(value: string): string {
  const clean = value.replace(/[\s().-]/g, "").replace(/^00221/, "+221");
  return /^[37]\d{8}$/.test(clean) ? `+221${clean}` : clean;
}
function parseSubmission(raw: unknown) {
  const b = obj(raw);
  const allowed = ["first_name","last_name","birth_date","phone","email","address","city","profession","experience","license_number","license_expiry","owns_vehicle","vehicle_type"];
  if (Object.keys(b).some(k => !allowed.includes(k))) throw new Error("Champ non autorisé.");
  const phone = normalizePhone(str(b["phone"], "Téléphone", 30));
  if (!/^\+221[37]\d{8}$/.test(phone)) throw new Error("Téléphone invalide.");
  const email = str(b["email"], "Email", 254, false).toLowerCase();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Email invalide.");
  if (typeof b["owns_vehicle"] !== "boolean") throw new Error("Possession de véhicule invalide.");
  const vehicle = b["owns_vehicle"] ? str(b["vehicle_type"], "Type de véhicule", 100) : "";
  const birth = date(b["birth_date"], "Date de naissance");
  if (birth > new Date().toISOString().slice(0, 10)) throw new Error("Date de naissance invalide.");
  return {
    first_name: str(b["first_name"], "Prénom", 100), last_name: str(b["last_name"], "Nom", 100), birth_date: birth, phone,
    email: email || null, address: str(b["address"], "Adresse", 250), city: str(b["city"], "Ville", 100),
    profession: str(b["profession"], "Profession", 100), experience: str(b["experience"], "Expérience", 250),
    license_number: str(b["license_number"], "Permis", 80), license_expiry: date(b["license_expiry"], "Validité du permis"),
    owns_vehicle: b["owns_vehicle"] ? 1 : 0, vehicle_type: vehicle || null,
  };
}
async function sha(value: string) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(d), x => x.toString(16).padStart(2, "0")).join("");
}
const audit = (ctx: AdmissionContext, action: string, id: string, details: unknown, user = ctx.session?.user_id ?? null) =>
  ctx.DB.prepare("INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) VALUES(?,?,?,'admission_request',?,?)")
    .bind(crypto.randomUUID(), user, action, id, JSON.stringify(details));

export async function admissionRoutes(request: Request, ctx: AdmissionContext): Promise<Response | null> {
  const url = new URL(request.url), path = url.pathname, method = request.method;
  const detail = path.match(/^\/api\/adhesions\/([0-9a-f-]{36})$/);
  const action = path.match(/^\/api\/adhesions\/([0-9a-f-]{36})\/action$/);
  if (path === "/api/adhesions/capabilities" && method === "GET") return ctx.json({ enabled: true, version: 1 });
  if (path === "/api/public/adhesions" && method === "POST") {
    let data;
    try { data = parseSubmission(await request.json()); } catch (e) { return ctx.json({ error: e instanceof Error ? e.message : "Données invalides." }, 400); }
    const now = Math.floor(Date.now() / 1000);
    const bucket = await sha(`${request.headers.get("CF-Connecting-IP") ?? "local"}:${Math.floor(now / 3600)}`);
    const limit = await ctx.DB.prepare(`INSERT INTO admission_submission_limits(bucket,attempts,expires_at) VALUES(?,1,?)
      ON CONFLICT(bucket) DO UPDATE SET attempts=attempts+1 RETURNING attempts`).bind(bucket, now + 3600).first<{ attempts: number }>();
    await ctx.DB.prepare("DELETE FROM admission_submission_limits WHERE expires_at < ?").bind(now).run();
    if ((limit?.attempts ?? 0) > 5) return ctx.json({ error: "Trop de demandes envoyées. Réessayez dans une heure." }, 429);
    const duplicate = await ctx.DB.prepare(`SELECT 'demande' AS kind FROM admission_requests WHERE status<>'refusee' AND (phone=? OR (? IS NOT NULL AND email=?))
      UNION ALL SELECT 'membre' FROM members WHERE REPLACE(phone,' ','') IN (?,?) LIMIT 1`).bind(data.phone, data.email, data.email, data.phone, data.phone.slice(4)).first<{ kind: string }>();
    if (duplicate) return ctx.json({ error: duplicate.kind === "membre" ? "Ce numéro appartient déjà à un membre du GIE. Contactez l’administration." : "Une demande est déjà en cours pour ce téléphone ou cet email." }, 409);
    const id = crypto.randomUUID();
    try {
      await ctx.DB.batch([
        ctx.DB.prepare(`INSERT INTO admission_requests(id,first_name,last_name,birth_date,phone,email,address,city,profession,experience,license_number,license_expiry,owns_vehicle,vehicle_type)
          VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id, data.first_name, data.last_name, data.birth_date, data.phone, data.email, data.address, data.city,
          data.profession, data.experience, data.license_number, data.license_expiry, data.owns_vehicle, data.vehicle_type),
        audit(ctx, "admission_submitted", id, { status: "attente" }, null),
      ]);
    } catch { return ctx.json({ error: "Une demande est déjà en cours pour ce téléphone ou cet email." }, 409); }
    return ctx.json({ success: true, status: "attente", reference: id.slice(0, 8).toUpperCase() }, 201);
  }
  if (!path.startsWith("/api/adhesions")) return null;
  if (!ctx.session) return ctx.json({ error: "Connexion requise." }, 401);
  if (!has(ctx.session, [...managers, ...finance])) return ctx.json({ error: "Accès réservé aux administrateurs autorisés." }, 403);

  if (path === "/api/adhesions" && method === "GET") {
    const where: string[] = [], args: (string | number)[] = [];
    const q = (url.searchParams.get("q") ?? "").trim().slice(0, 80), st = url.searchParams.get("status") ?? "";
    if (q) { where.push("(first_name || ' ' || last_name LIKE ? OR last_name || ' ' || first_name LIKE ? OR phone LIKE ?)"); args.push(`%${q}%`, `%${q}%`, `%${q.replace(/\s/g, "")}%`); }
    if (statuses.includes(st)) { where.push("status=?"); args.push(st); }
    for (const [key, op] of [["from", ">="], ["to", "<="]] as const) {
      const v = url.searchParams.get(key);
      if (v && /^\d{4}-\d{2}-\d{2}$/.test(v)) { where.push(`date(submitted_at) ${op} ?`); args.push(v); }
    }
    const page = Math.max(1, Math.min(10000, Number(url.searchParams.get("page")) || 1)), size = 20;
    const clause = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const [rows, total, counts] = await ctx.DB.batch([
      ctx.DB.prepare(`SELECT a.*, m.matricule FROM admission_requests a LEFT JOIN members m ON m.id=a.member_id ${clause} ORDER BY submitted_at DESC LIMIT ? OFFSET ?`).bind(...args, size, (page - 1) * size),
      ctx.DB.prepare(`SELECT COUNT(*) AS n FROM admission_requests ${clause}`).bind(...args),
      ctx.DB.prepare("SELECT status, COUNT(*) AS n FROM admission_requests GROUP BY status"),
    ]);
    const c: Record<string, number> = { total: 0 };
    for (const r of (counts?.results ?? []) as { status: string; n: number }[]) { c[r.status] = r.n; c["total"] = (c["total"] ?? 0) + r.n; }
    return ctx.json({ requests: rows?.results ?? [], total: (total?.results?.[0] as { n: number } | undefined)?.n ?? 0, counts: c, page, page_size: size });
  }
  if (detail?.[1] && method === "GET") {
    const row = await ctx.DB.prepare("SELECT a.*, m.matricule FROM admission_requests a LEFT JOIN members m ON m.id=a.member_id WHERE a.id=?").bind(detail[1]).first();
    if (!row) return ctx.json({ error: "Demande introuvable." }, 404);
    const history = await ctx.DB.prepare(`SELECT l.id,l.action,l.created_at,l.user_id,COALESCE(u.display_name,u.login_identifier) AS actor_name,l.details
      FROM audit_logs l LEFT JOIN users u ON u.id=l.user_id WHERE l.entity_type='admission_request' AND l.entity_id=? ORDER BY l.created_at DESC`).bind(detail[1]).all();
    return ctx.json({ request: row, history: history.results });
  }
  if (!action?.[1] || method !== "POST") return ctx.json({ error: "Route introuvable" }, 404);
  const id = action[1];
  let body: Record<string, unknown>;
  try { body = obj(await request.json()); } catch { return ctx.json({ error: "Données invalides." }, 400); }
  const kind = body["action"], version = body["version"];
  if (typeof version !== "number" || !Number.isInteger(version)) return ctx.json({ error: "Version du dossier manquante." }, 400);
  const current = await ctx.DB.prepare("SELECT * FROM admission_requests WHERE id=?").bind(id).first<Record<string, unknown>>();
  if (!current) return ctx.json({ error: "Demande introuvable." }, 404);
  const stale = () => ctx.json({ error: "Le dossier a été modifié entre-temps. Rechargez-le avant de continuer." }, 409);
  if (current["version"] !== version) return stale();
  const note = (key: string, max = 2000) => { try { return str(body[key], "Observation", max, false); } catch { return null; } };
  const changed = (r: D1Result | undefined) => (r?.meta?.changes ?? 0) > 0;

  if (kind === "payment") {
    if (!has(ctx.session, finance)) return ctx.json({ error: "Seuls le trésorier, le président ou le super administrateur confirment les frais." }, 403);
    const confirmed = body["confirmed"] === true, text = note("note", 500);
    if (text === null) return ctx.json({ error: "Observation invalide." }, 400);
    const [res] = await ctx.DB.batch([
      ctx.DB.prepare(`UPDATE admission_requests SET payment_status=?, payment_note=?, payment_confirmed_at=CASE WHEN ? THEN CURRENT_TIMESTAMP ELSE NULL END,
        payment_confirmed_by=CASE WHEN ? THEN ? ELSE NULL END, updated_at=CURRENT_TIMESTAMP, version=version+1 WHERE id=? AND version=?`)
        .bind(confirmed ? "confirme" : "non_confirme", text, confirmed ? 1 : 0, confirmed ? 1 : 0, ctx.session.user_id, id, version),
      ctx.DB.prepare(`INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) SELECT ?,?,?,'admission_request',?,? WHERE changes()>0`)
        .bind(crypto.randomUUID(), ctx.session.user_id, confirmed ? "admission_payment_confirmed" : "admission_payment_unconfirmed", id, JSON.stringify({ amount: 5000 })),
    ]);
    return changed(res) ? ctx.json({ success: true }) : stale();
  }
  if (!has(ctx.session, managers)) return ctx.json({ error: "Seuls les responsables autorisés décident des adhésions." }, 403);
  if (!open.includes(String(current["status"]))) return ctx.json({ error: "Cette demande est déjà traitée." }, 409);

  if (kind === "status" || kind === "note") {
    const next = kind === "status" ? body["status"] : current["status"];
    if (!["attente", "examen", "incomplet"].includes(String(next))) return ctx.json({ error: "Utilisez Accepter ou Refuser pour une décision." }, 400);
    const text = note("note");
    if (text === null) return ctx.json({ error: "Observation invalide." }, 400);
    const [res] = await ctx.DB.batch([
      ctx.DB.prepare("UPDATE admission_requests SET status=?, admin_note=?, processed_by=?, updated_at=CURRENT_TIMESTAMP, version=version+1 WHERE id=? AND version=? AND status IN ('attente','examen','incomplet')")
        .bind(next, text, ctx.session.user_id, id, version),
      ctx.DB.prepare(`INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) SELECT ?,?,?,'admission_request',?,? WHERE changes()>0`)
        .bind(crypto.randomUUID(), ctx.session.user_id, kind === "status" ? "admission_status_changed" : "admission_updated", id, JSON.stringify({ from: current["status"], to: next })),
    ]);
    return changed(res) ? ctx.json({ success: true }) : stale();
  }
  if (kind === "reject") {
    const reason = note("reason", 1000);
    if (!reason) return ctx.json({ error: "Indiquez le motif du refus." }, 400);
    const [res] = await ctx.DB.batch([
      ctx.DB.prepare(`UPDATE admission_requests SET status='refusee', refusal_reason=?, processed_by=?, processed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP, version=version+1
        WHERE id=? AND version=? AND status IN ('attente','examen','incomplet')`).bind(reason, ctx.session.user_id, id, version),
      ctx.DB.prepare(`INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) SELECT ?,?,'admission_rejected','admission_request',?,? WHERE changes()>0`)
        .bind(crypto.randomUUID(), ctx.session.user_id, id, JSON.stringify({ from: current["status"] })),
    ]);
    return changed(res) ? ctx.json({ success: true }) : stale();
  }
  if (kind === "accept") {
    const phone = String(current["phone"]);
    if (await ctx.DB.prepare("SELECT id FROM members WHERE REPLACE(phone,' ','') IN (?,?)").bind(phone, phone.slice(4)).first())
      return ctx.json({ error: "Ce téléphone appartient déjà à un membre. Vérifiez le doublon avant acceptation." }, 409);
    const userId = crypto.randomUUID(), memberId = crypto.randomUUID(), password = ctx.password(), hash = await ctx.hashPassword(password);
    // Every statement is guarded by the claimable state, so a concurrent or
    // stale decision changes nothing, including the matricule counter.
    const guard = "EXISTS (SELECT 1 FROM admission_requests WHERE id=? AND version=? AND member_id IS NULL AND status IN ('attente','examen','incomplet'))";
    const mat = "(SELECT 'VIPBGG-' || printf('%03d', last_number) FROM membership_identifier_counter WHERE id=1)";
    try {
      const results = await ctx.DB.batch([
        ctx.DB.prepare(`UPDATE membership_identifier_counter SET last_number=last_number+1 WHERE id=1 AND ${guard}`).bind(id, version),
        ctx.DB.prepare(`INSERT INTO users(id,login_identifier,password_hash,role,is_active,must_change_password) SELECT ?,${mat},?,'member',1,1 WHERE ${guard}`).bind(userId, hash, id, version),
        ctx.DB.prepare(`INSERT INTO members(id,user_id,matricule,first_name,last_name,phone,email,address,birth_date,join_date,license_number,license_expiry,status,effective_status,platform,allow_shared_phone)
          SELECT ?,?,${mat},first_name,last_name,phone,email,address || ', ' || city,birth_date,date('now'),license_number,license_expiry,'actif','actif','Autre',0
          FROM admission_requests WHERE id=? AND version=? AND member_id IS NULL AND status IN ('attente','examen','incomplet')`).bind(memberId, userId, id, version),
        ctx.DB.prepare(`INSERT INTO member_dossiers(id,driver_id,address,birth_place,cni_encrypted,commune,department,email,first_name,identity_type,last_name,license_category,license_number,phone,region,secondary_phone,sex,status,updated_at)
          SELECT ?,?,address,'',NULL,city,'',COALESCE(email,''),first_name,'',last_name,'',license_number,phone,'','','','profil_a_completer',CURRENT_TIMESTAMP
          FROM admission_requests WHERE id=? AND version=? AND member_id IS NULL AND status IN ('attente','examen','incomplet')`).bind(crypto.randomUUID(), memberId, id, version),
        ctx.DB.prepare(`INSERT INTO user_roles(id,user_id,role) SELECT ?,?,'chauffeur' WHERE ${guard}`).bind(crypto.randomUUID(), userId, id, version),
        ctx.DB.prepare(`INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) SELECT ?,?,'member_created','member',?,json_object('matricule',${mat},'source','admission') WHERE ${guard}`)
          .bind(crypto.randomUUID(), ctx.session.user_id, memberId, id, version),
        ctx.DB.prepare(`INSERT INTO audit_logs(id,user_id,action,entity_type,entity_id,details) SELECT ?,?,'admission_accepted','admission_request',?,json_object('matricule',${mat},'member_id',?) WHERE ${guard}`)
          .bind(crypto.randomUUID(), ctx.session.user_id, id, memberId, id, version),
        ctx.DB.prepare(`UPDATE admission_requests SET status='acceptee', member_id=?, processed_by=?, processed_at=CURRENT_TIMESTAMP, updated_at=CURRENT_TIMESTAMP, version=version+1
          WHERE id=? AND version=? AND member_id IS NULL AND status IN ('attente','examen','incomplet')`).bind(memberId, ctx.session.user_id, id, version),
      ]);
      if (!changed(results[results.length - 1])) return stale();
    } catch { return ctx.json({ error: "Acceptation impossible : doublon ou données incompatibles. Aucun membre n’a été créé." }, 409); }
    const created = await ctx.DB.prepare("SELECT matricule FROM members WHERE id=?").bind(memberId).first<{ matricule: string }>();
    return ctx.json({ success: true, matricule: created?.matricule, temporary_password: password });
  }
  return ctx.json({ error: "Action non prise en charge." }, 400);
}