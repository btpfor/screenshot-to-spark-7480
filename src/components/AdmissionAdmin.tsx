import { useState } from "react";
import { Link, useRouter } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";
import { toast } from "sonner";
import { ArrowLeft, ChevronLeft, ChevronRight, Eye, EyeOff, Inbox, LogOut, RefreshCw, Search, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/Logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import { AdmissionDetail } from "@/components/AdmissionDetail";
import { admissionLabels, admissionStatuses } from "@/lib/admission-rules";
import { admissionRequest } from "@/lib/admission-api";
import { admissionSessionQuery, admissionListQuery, mayReadAdmissions } from "@/lib/admission-queries";
import type { AdmissionFilters } from "@/lib/admission-queries";

export function AdmissionAdmin({ filters, update }: { filters: AdmissionFilters; update(filters: AdmissionFilters): void }) {
  const state = useQuery(admissionSessionQuery), queryClient = useQueryClient(), router = useRouter();
  const s = state.data?.session;
  const [id, setId] = useState<string | null>(null);
  const list = useQuery({ ...admissionListQuery(filters), enabled: !!s && !s.must_change_password && mayReadAdmissions(s.user.roles) });
  const logout = async () => {
    try { await admissionRequest("/api/auth/logout", z.object({ success: z.boolean() }), {}); queryClient.removeQueries({ queryKey: ["admission-list"] }); queryClient.removeQueries({ queryKey: ["admission-detail"] }); await queryClient.invalidateQueries({ queryKey: admissionSessionQuery.queryKey }); await router.invalidate(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Déconnexion impossible."); }
  };
  return <div className="min-h-screen bg-background">
    <header className="safe-top border-b bg-card"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4"><Link to="/"><Logo /></Link><div className="flex flex-wrap gap-2"><Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft className="h-4 w-4" />Accueil</Link></Button>{s && <Button variant="outline" size="sm" onClick={logout}><LogOut className="h-4 w-4" />Déconnexion</Button>}</div></div></header>
    <main className="safe-bottom mx-auto max-w-7xl space-y-7 px-4 py-8 sm:px-6">
      <header><p className="text-sm font-bold uppercase tracking-widest text-gold">Administration du GIE</p><h1 className="mt-2 text-2xl font-bold sm:text-3xl">Demandes d’adhésion</h1></header>
      {state.isPending ? <p>Vérification de votre accès…</p> : !state.data?.available ? <section role="status" className="space-y-4 border-y py-8"><Inbox className="h-8 w-8 text-gold" /><h2 className="text-xl font-semibold">Service d’adhésion en attente d’activation</h2><p className="text-muted-foreground">{state.data?.error}</p><Button variant="outline" onClick={() => state.refetch()}><RefreshCw className="h-4 w-4" />Vérifier à nouveau</Button></section>
        : !s || s.must_change_password ? <WorkerLogin key={s?.must_change_password ? "change" : "login"} change={s?.must_change_password === true} onSuccess={async () => { await queryClient.invalidateQueries({ queryKey: admissionSessionQuery.queryKey }); await router.invalidate(); }} />
        : !mayReadAdmissions(s.user.roles) ? <p role="alert" className="text-destructive">Votre compte n’est pas autorisé à consulter les demandes d’adhésion.</p> : <>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">{[["total", "Total"], ...admissionStatuses.map(status => [status, admissionLabels[status]])].map(([key, label]) => <div key={key} className="rounded-lg border bg-card p-4"><p className="text-sm text-muted-foreground">{label}</p><p className="mt-1 text-3xl font-bold">{list.data?.counts[key ?? "total"] ?? 0}</p></div>)}</div>
        <section className="space-y-5">
          <div className="grid items-end gap-3 md:grid-cols-[minmax(0,2fr)_minmax(0,1.3fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <div className="space-y-1.5"><Label htmlFor="admission-search">Nom ou téléphone</Label><div className="relative"><Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" /><Input id="admission-search" maxLength={80} placeholder="Rechercher une demande" className="pl-9" value={filters.q ?? ""} onChange={e => update({ ...filters, q: e.target.value, page: 1 })} /></div></div>
            <div className="space-y-1.5"><Label htmlFor="filter-status">Statut</Label><Select value={filters.status || "all"} onValueChange={value => update({ ...filters, status: value === "all" ? "" : value, page: 1 })}><SelectTrigger id="filter-status"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Tous les statuts</SelectItem>{admissionStatuses.map(status => <SelectItem key={status} value={status}>{admissionLabels[status]}</SelectItem>)}</SelectContent></Select></div>
            <div className="space-y-1.5"><Label htmlFor="filter-from">Du</Label><Input id="filter-from" type="date" value={filters.from ?? ""} onChange={e => update({ ...filters, from: e.target.value, page: 1 })} /></div>
            <div className="space-y-1.5"><Label htmlFor="filter-to">Au</Label><Input id="filter-to" type="date" value={filters.to ?? ""} onChange={e => update({ ...filters, to: e.target.value, page: 1 })} /></div>
            <Button variant="outline" size="icon" aria-label="Actualiser les demandes" onClick={() => list.refetch()}><RefreshCw className="h-4 w-4" /></Button>
          </div>
          {list.isPending ? <p>Chargement des demandes…</p> : list.error ? <p role="alert" className="text-destructive">{list.error.message}</p> : !list.data?.requests.length ? <div className="border-y py-12 text-center"><Inbox className="mx-auto mb-3 h-8 w-8 text-muted-foreground" /><p>Aucune demande correspondant à votre recherche.</p></div> : <>
            <div className="hidden overflow-x-auto rounded-lg border md:block"><table className="w-full text-left text-sm"><thead className="bg-muted"><tr>{["Candidat", "Contact", "Profession / expérience", "Date", "Statut", ""].map((label, index) => <th key={index} scope="col" className="p-3 font-semibold">{label}</th>)}</tr></thead><tbody>{list.data.requests.map(r => <tr key={r.id} className="border-t"><td className="p-3 font-medium">{r.first_name} {r.last_name}</td><td className="p-3"><p>{r.phone}</p><p className="break-all text-xs text-muted-foreground">{r.email || "—"}</p></td><td className="max-w-56 p-3"><p>{r.profession}</p><p className="text-xs text-muted-foreground">{r.experience}</p></td><td className="p-3">{r.submitted_at.slice(0, 10)}</td><td className="p-3"><Badge variant={r.status === "acceptee" ? "default" : "secondary"}>{admissionLabels[r.status]}</Badge></td><td className="p-3"><Button variant="ghost" size="icon" aria-label={`Consulter ${r.first_name} ${r.last_name}`} onClick={() => setId(r.id)}><Eye className="h-4 w-4" /></Button></td></tr>)}</tbody></table></div>
            <div className="grid gap-3 md:hidden">{list.data.requests.map(r => <article key={r.id} className="space-y-3 rounded-lg border bg-card p-4"><div className="flex flex-wrap items-center justify-between gap-2"><h2 className="break-words font-semibold">{r.first_name} {r.last_name}</h2><Badge variant="secondary">{admissionLabels[r.status]}</Badge></div><p className="text-sm">{r.phone} · {r.submitted_at.slice(0, 10)}</p><p className="break-all text-sm text-muted-foreground">{r.email || "Email non renseigné"}</p><p className="text-sm">{r.profession} · {r.experience}</p><Button className="w-full" variant="outline" onClick={() => setId(r.id)}><Eye className="h-4 w-4" />Consulter le dossier</Button></article>)}</div>
          </>}
          {list.data && list.data.total > 20 && <div className="flex items-center justify-between gap-3"><Button variant="outline" size="icon" aria-label="Page précédente" disabled={(filters.page ?? 1) <= 1} onClick={() => update({ ...filters, page: (filters.page ?? 1) - 1 })}><ChevronLeft /></Button><p className="text-sm">Page {filters.page ?? 1} / {Math.ceil(list.data.total / 20)}</p><Button variant="outline" size="icon" aria-label="Page suivante" disabled={(filters.page ?? 1) * 20 >= list.data.total} onClick={() => update({ ...filters, page: (filters.page ?? 1) + 1 })}><ChevronRight /></Button></div>}
        </section>
        {id && <AdmissionDetail key={id} id={id} roles={s.user.roles} close={() => setId(null)} />}
      </>}
    </main>
  </div>;
}
function WorkerLogin({ change, onSuccess }: { change: boolean; onSuccess(): Promise<void> }) {
  const [show, setShow] = useState(false), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault(); setError(""); const f = new FormData(e.currentTarget);
    const identifier = String(f.get("identifier") ?? "").trim(), password = String(f.get("password") ?? ""), next = String(f.get("new_password") ?? "");
    if (!password || password.length > 256 || (!change && (!identifier || identifier.length > 254)) || (change && (next.length < 6 || next.length > 256))) { setError("Vérifiez l’identifiant et les mots de passe (au moins 6 caractères pour le nouveau)."); return; }
    setBusy(true);
    try {
      await admissionRequest(change ? "/api/auth/change-password" : "/api/auth/login", z.object({ success: z.boolean() }), change ? { current_password: password, new_password: next } : { login_identifier: identifier, password });
      await onSuccess();
    } catch (e) { setError(e instanceof Error ? e.message : "Connexion impossible."); }
    finally { setBusy(false); }
  };
  return <form onSubmit={submit} className="mx-auto max-w-md space-y-5 rounded-lg border bg-card p-6 shadow-card"><ShieldCheck className="h-8 w-8 text-gold" /><h2 className="text-xl font-bold">{change ? "Changer le mot de passe provisoire" : "Connexion administrative"}</h2>
    {!change && <div className="space-y-2"><Label htmlFor="worker-identifier">Identifiant</Label><Input id="worker-identifier" name="identifier" autoComplete="username" required maxLength={254} /></div>}
    <div className="space-y-2"><Label htmlFor="worker-password">{change ? "Mot de passe actuel" : "Mot de passe"}</Label><div className="relative"><Input id="worker-password" name="password" type={show ? "text" : "password"} autoComplete="current-password" required maxLength={256} className="pr-12" /><Button type="button" variant="ghost" size="icon" className="absolute right-0 top-0" aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} onClick={() => setShow(!show)}>{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</Button></div></div>
    {change && <div className="space-y-2"><Label htmlFor="worker-new-password">Nouveau mot de passe</Label><Input id="worker-new-password" name="new_password" type={show ? "text" : "password"} autoComplete="new-password" minLength={6} maxLength={256} required /></div>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={busy} className="w-full">{busy ? "Vérification…" : change ? "Enregistrer mon mot de passe" : "Se connecter"}</Button>
  </form>;
}