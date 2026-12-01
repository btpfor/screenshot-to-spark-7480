import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Check, Copy, Save, ShieldCheck, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { admissionRequest, admissionDetailSchema, admissionActionSchema } from "@/lib/admission-api";
import { admissionLabels, canManageAdmissions, canConfirmAdmissionPayment } from "@/lib/admission-rules";
import type { AdmissionRecord } from "@/lib/admission-rules";

const dateTime = (date: string | null) => date ? new Date(date.includes("T") ? date : date.replace(" ", "T") + "Z").toLocaleString("fr-SN") : "—";
const historyLabels: Record<string, string> = {
  admission_submitted: "Demande reçue", admission_status_changed: "Statut modifié", admission_updated: "Observation enregistrée",
  admission_rejected: "Demande refusée", admission_accepted: "Demande acceptée", admission_payment_confirmed: "Frais confirmés", admission_payment_unconfirmed: "Confirmation des frais annulée",
};
export function AdmissionDetail({ id, roles, close }: { id: string; roles: string[]; close(): void }) {
  const queryClient = useQueryClient();
  const detail = useQuery({ queryKey: ["admission-detail", id], retry: false, queryFn: () => admissionRequest(`/api/adhesions/${encodeURIComponent(id)}`, admissionDetailSchema) });
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<"accept" | "reject" | "payment" | null>(null);
  const [reason, setReason] = useState("");
  const [credentials, setCredentials] = useState<{ matricule: string; password: string } | null>(null);
  const r = detail.data?.request;
  const act = async (body: Record<string, unknown>) => {
    if (!r || busy) return;
    setBusy(true);
    try {
      const result = await admissionRequest(`/api/adhesions/${encodeURIComponent(id)}/action`, admissionActionSchema, { ...body, version: r.version });
      if (result.matricule && result.temporary_password) setCredentials({ matricule: result.matricule, password: result.temporary_password });
      setConfirmation(null);
      await Promise.all([queryClient.invalidateQueries({ queryKey: ["admission-detail", id] }), queryClient.invalidateQueries({ queryKey: ["admission-list"] })]);
      toast.success("Dossier mis à jour.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Opération impossible.");
      await queryClient.invalidateQueries({ queryKey: ["admission-detail", id] });
    } finally { setBusy(false); }
  };
  return <>
    <Dialog open onOpenChange={open => { if (!open && !busy && !credentials) close(); }}>
      <DialogContent className="max-w-3xl">
        <DialogHeader><DialogTitle>{r ? `${r.first_name} ${r.last_name}` : "Demande d’adhésion"}</DialogTitle><DialogDescription>{r ? `Demande reçue le ${dateTime(r.submitted_at)}` : "Dossier du candidat"}</DialogDescription></DialogHeader>
        {detail.isPending ? <p>Chargement du dossier…</p> : detail.error ? <div role="alert" className="space-y-3 text-destructive"><p>{detail.error.message}</p><Button variant="outline" onClick={() => detail.refetch()}>Réessayer</Button></div> : r && <>
          <div className="flex flex-wrap items-center gap-2"><Badge variant={r.status === "acceptee" ? "default" : "secondary"}>{admissionLabels[r.status]}</Badge>{r.matricule && <span className="break-all font-mono font-bold text-primary">{r.matricule}</span>}</div>
          <dl className="grid gap-4 border-y py-5 sm:grid-cols-2">
            {[["Date de naissance", r.birth_date], ["Téléphone", r.phone], ["Email", r.email || "Non renseigné"], ["Résidence", `${r.address}, ${r.city}`], ["Profession", r.profession], ["Expérience dans le transport", r.experience], ["Numéro de permis", r.license_number], ["Expiration du permis", r.license_expiry], ["Véhicule déclaré", r.owns_vehicle ? r.vehicle_type : "Non"], ["Traitement", dateTime(r.processed_at)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words text-sm font-medium">{value}</dd></div>)}
          </dl>
          <section className="space-y-3"><h3 className="font-semibold">Frais d’adhésion · 5 000 FCFA</h3><p className="text-sm">{r.payment_status === "confirme" ? `Paiement confirmé le ${dateTime(r.payment_confirmed_at)}` : "Paiement non confirmé"}</p>
            {r.payment_note && <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.payment_note}</p>}
            {canConfirmAdmissionPayment(roles) && <Button disabled={busy} variant="outline" onClick={() => setConfirmation("payment")}><ShieldCheck className="h-4 w-4" />{r.payment_status === "confirme" ? "Modifier la confirmation des frais" : "Confirmer les frais"}</Button>}
          </section>
          <Review key={`${r.id}-${r.version}`} r={r} enabled={canManageAdmissions(roles)} busy={busy} act={act} />
          {r.refusal_reason && <section className="border-t pt-4"><h3 className="font-semibold">Motif du refus</h3><p className="mt-2 whitespace-pre-wrap text-sm">{r.refusal_reason}</p></section>}
          {canManageAdmissions(roles) && !["acceptee", "refusee"].includes(r.status) && <div className="grid gap-3 sm:grid-cols-2"><Button disabled={busy} onClick={() => setConfirmation("accept")}><Check className="h-4 w-4" />Accepter la demande</Button><Button disabled={busy} variant="destructive" onClick={() => setConfirmation("reject")}><X className="h-4 w-4" />Refuser la demande</Button></div>}
          <section className="border-t pt-4"><h3 className="mb-3 font-semibold">Historique</h3><ol className="space-y-3">{detail.data?.history.map(event => <li key={event.id} className="border-l-2 border-accent pl-3"><p className="text-sm font-medium">{historyLabels[event.action] ?? event.action}</p><p className="break-words text-xs text-muted-foreground">{dateTime(event.created_at)} · {event.actor_name ?? "Candidat"}</p></li>)}</ol></section>
        </>}
      </DialogContent>
    </Dialog>
    <Dialog open={confirmation !== null} onOpenChange={open => { if (!open && !busy) setConfirmation(null); }}>
      <DialogContent>
        <DialogHeader><DialogTitle>{confirmation === "accept" ? "Accepter cette demande ?" : confirmation === "reject" ? "Refuser cette demande ?" : "Confirmation des frais"}</DialogTitle><DialogDescription>{confirmation === "accept" ? "Le candidat sera enregistré comme membre officiel du GIE. Un identifiant et un mot de passe provisoire seront créés." : confirmation === "reject" ? "Le dossier sera conservé dans l’historique." : "La confirmation du paiement ne valide pas l’adhésion."}</DialogDescription></DialogHeader>
        {confirmation === "reject" ? <div className="space-y-2"><Label htmlFor="refusal-reason">Motif du refus *</Label><Textarea id="refusal-reason" maxLength={1000} value={reason} onChange={e => setReason(e.target.value)} /></div> : confirmation === "payment" ? <div className="space-y-2"><Label htmlFor="payment-note">Observation sur les frais</Label><Textarea id="payment-note" maxLength={500} value={reason} onChange={e => setReason(e.target.value)} /></div> : r?.payment_status !== "confirme" && <p className="text-sm text-warning">Le paiement des frais n’est pas confirmé.</p>}
        <DialogFooter><Button disabled={busy} variant="outline" onClick={() => setConfirmation(null)}>Annuler</Button><Button disabled={busy || (confirmation === "reject" && !reason.trim())} variant={confirmation === "reject" ? "destructive" : "default"} onClick={() => act(confirmation === "payment" ? { action: "payment", confirmed: r?.payment_status !== "confirme", note: reason } : confirmation === "reject" ? { action: "reject", reason } : { action: "accept" })}>{busy ? "Enregistrement…" : "Confirmer"}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
    <Dialog open={credentials !== null} onOpenChange={open => { if (!open) setCredentials(null); }}>
      <DialogContent><DialogHeader><DialogTitle>Membre enregistré</DialogTitle><DialogDescription>Communiquez ces accès au membre de manière confidentielle. Le mot de passe devra être changé à la première connexion.</DialogDescription></DialogHeader>
        <dl className="space-y-3"><div><dt className="text-sm text-muted-foreground">Identifiant</dt><dd className="break-all font-mono text-xl font-bold">{credentials?.matricule}</dd></div><div><dt className="text-sm text-muted-foreground">Mot de passe provisoire</dt><dd className="font-mono text-xl">{credentials?.password}</dd></div></dl>
        <Button variant="outline" onClick={async () => { if (!credentials) return; try { await navigator.clipboard.writeText(`Identifiant : ${credentials.matricule}\nMot de passe provisoire : ${credentials.password}`); toast.success("Accès copiés."); } catch { toast.error("La copie est indisponible."); } }}><Copy className="h-4 w-4" />Copier les accès</Button>
        <Button onClick={() => setCredentials(null)}>J’ai conservé les accès</Button>
      </DialogContent>
    </Dialog>
  </>;
}
function Review({ r, enabled, busy, act }: { r: AdmissionRecord; enabled: boolean; busy: boolean; act(body: Record<string, unknown>): Promise<void> }) {
  const [note, setNote] = useState(r.admin_note);
  const [status, setStatus] = useState(r.status);
  const editable = enabled && !["acceptee", "refusee"].includes(r.status);
  return <section className="space-y-3 border-t pt-4"><h3 className="font-semibold">Examen administratif</h3>
    {editable ? <><Label htmlFor="admission-status">Statut du dossier</Label><Select value={status} onValueChange={v => { if (v === "attente" || v === "examen" || v === "incomplet") setStatus(v); }}><SelectTrigger id="admission-status"><SelectValue /></SelectTrigger><SelectContent>{(["attente", "examen", "incomplet"] as const).map(s => <SelectItem key={s} value={s}>{admissionLabels[s]}</SelectItem>)}</SelectContent></Select>
      <Label htmlFor="admission-note">Observation administrative</Label><Textarea id="admission-note" maxLength={2000} rows={3} value={note} onChange={e => setNote(e.target.value)} />
      <Button variant="outline" disabled={busy} onClick={() => act({ action: "status", status, note })}><Save className="h-4 w-4" />Enregistrer l’examen</Button></> : <p className="whitespace-pre-wrap text-sm text-muted-foreground">{r.admin_note || "Aucune observation."}</p>}
  </section>;
}