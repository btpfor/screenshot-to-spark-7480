import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { ArrowLeft, BadgeCheck, CheckCircle2, ClipboardList, Copy, HandHeart, Home, ShieldCheck, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Logo } from "@/components/Logo";
import { ADMISSION_PHONE, ADMISSION_TREASURER, admissionSchema } from "@/lib/admission-rules";
import { submitAdmission } from "@/lib/admission-api";
import { admissionAvailabilityQuery } from "@/lib/admission-queries";
import hero from "@/assets/hero-dakar.jpg";

export const Route = createFileRoute("/adherer")({
  head: () => ({ meta: [
    { title: "Adhérer au GIE — VIP BOK GUIS GUIS Transport Sénégal" },
    { name: "description", content: "Soumettez votre demande d’adhésion au GIE VIP BOK GUIS GUIS Transport Sénégal. Chaque demande est examinée par les responsables." },
    { property: "og:title", content: "Adhérer au GIE VIP BOK GUIS GUIS" },
    { property: "og:description", content: "Demande d’adhésion en ligne, examinée par les administrateurs du GIE." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }),
  component: Adherer,
});

type Errors = Partial<Record<string, string>>;
const benefits = [
  { icon: HandHeart, title: "Solidarité", text: "Un accompagnement collectif en cas d’accident, de panne ou de difficulté." },
  { icon: Users, title: "Une voix collective", text: "Défendre ensemble les conditions de travail des chauffeurs." },
  { icon: ShieldCheck, title: "Professionnalisation", text: "Suivi des permis, assurances et bonnes pratiques du métier." },
];

function Field({ id, label, error, children }: { id: string; label: string; error?: string | undefined; children: React.ReactNode }) {
  return <div className="min-w-0 space-y-1.5"><Label htmlFor={id}>{label}</Label>{children}{error && <p id={`${id}-error`} className="text-sm text-destructive">{error}</p>}</div>;
}

function Adherer() {
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [vehicle, setVehicle] = useState(false);
  const [done, setDone] = useState(false);
  const availability = useQuery(admissionAvailabilityQuery);

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!availability.data?.available) { toast.error(availability.data?.error || "Le service d’adhésion n’est pas encore disponible."); return; }
    const f = new FormData(e.currentTarget), get = (k: string) => String(f.get(k) ?? "");
    const parsed = admissionSchema.safeParse({
      first_name: get("first_name"), last_name: get("last_name"), birth_date: get("birth_date"), phone: get("phone"), email: get("email"),
      address: get("address"), city: get("city"), profession: get("profession"), experience: get("experience"),
      license_number: get("license_number"), license_expiry: get("license_expiry"), owns_vehicle: vehicle, vehicle_type: get("vehicle_type"),
    });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) { const k = String(issue.path[0]); next[k] ??= issue.message; }
      setErrors(next); toast.error("Vérifiez les champs signalés."); return;
    }
    setErrors({}); setBusy(true);
    try { await submitAdmission(parsed.data); setDone(true); window.scrollTo({ top: 0 }); }
    catch (err) { toast.error(err instanceof Error ? err.message : "Envoi impossible, réessayez."); }
    finally { setBusy(false); }
  };
  const input = (name: string, props: React.ComponentProps<typeof Input> = {}) =>
    <Input id={name} name={name} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} {...props} />;

  return (
    <div className="min-h-screen bg-background">
      <header className="safe-top border-b bg-card">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-3 sm:px-5 sm:py-4">
          <Link to="/" className="min-w-0"><Logo /></Link>
          <Button asChild variant="ghost" size="sm"><Link to="/"><ArrowLeft className="h-4 w-4" />Accueil</Link></Button>
        </div>
      </header>
      {done ? <Confirmation /> : (
        <main className="safe-bottom">
          <section className="relative overflow-hidden bg-navy text-navy-foreground">
            <img src={hero} alt="Transport professionnel à Dakar" className="absolute inset-0 h-full w-full object-cover" />
            <div className="bg-hero absolute inset-0" />
            <div className="relative mx-auto max-w-6xl px-5 py-12 sm:py-16">
              <p className="text-sm font-bold uppercase tracking-widest text-gold">Adhérer au GIE</p>
              <h1 className="mt-3 max-w-3xl text-3xl font-extrabold leading-tight sm:text-5xl">GIE VIP BOK GUIS GUIS Transport Sénégal</h1>
              <p className="mt-5 max-w-2xl text-base opacity-85 sm:text-lg">Un groupement de chauffeurs uni pour la solidarité, l’accès au financement automobile et la professionnalisation du transport au Sénégal.</p>
              <Button asChild className="mt-8 h-auto min-h-11 whitespace-normal bg-accent px-5 py-3 text-accent-foreground hover:bg-accent/90"><a href="#formulaire">Soumettre une demande d’adhésion</a></Button>
            </div>
          </section>
          <section className="mx-auto grid max-w-6xl gap-5 px-5 py-12 md:grid-cols-3">
            {benefits.map(b => <div key={b.title} className="rounded-2xl border bg-card p-6 shadow-card"><b.icon className="h-6 w-6 text-gold" /><h2 className="mt-3 font-semibold">{b.title}</h2><p className="mt-2 text-sm text-muted-foreground">{b.text}</p></div>)}
          </section>
          <section className="mx-auto grid max-w-6xl gap-5 px-5 md:grid-cols-2">
            <div className="border-t py-6"><h2 className="flex items-center gap-2 text-lg font-semibold"><ClipboardList className="h-5 w-5 text-gold" />Conditions d’adhésion</h2>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-muted-foreground"><li>Renseigner vos informations personnelles et professionnelles.</li><li>Régler les frais d’adhésion de 5 000 FCFA au trésorier du GIE.</li><li>Obtenir l’accord des responsables autorisés du GIE.</li></ul></div>
            <div className="border-t py-6"><h2 className="flex items-center gap-2 text-lg font-semibold"><BadgeCheck className="h-5 w-5 text-gold" />Processus de validation</h2>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground"><li>Vous envoyez votre demande.</li><li>Vous envoyez les frais au trésorier.</li><li>Les administrateurs examinent votre dossier.</li><li>En cas d’acceptation, votre identifiant de membre vous est communiqué.</li></ol>
              <p className="mt-3 text-sm font-medium">Soumettre une demande ne fait pas de vous un membre : toute demande est soumise à l’approbation des administrateurs autorisés.</p></div>
          </section>
          <section id="formulaire" className="mx-auto max-w-3xl scroll-mt-6 px-4 py-12 sm:px-5">
            <form noValidate onSubmit={submit} className="space-y-8 rounded-2xl border bg-card p-5 shadow-card sm:p-8">
              <div><h2 className="text-2xl font-bold">Demande d’adhésion</h2><p className="mt-1 text-sm text-muted-foreground">Les champs marqués * sont obligatoires. Aucun document n’est demandé.</p></div>
              {!availability.isPending && !availability.data?.available && <div role="status" className="space-y-3 border-l-2 border-gold bg-muted p-4"><p className="text-sm">Les demandes en ligne ne sont pas encore ouvertes. Aucune demande n’est enregistrée tant que le service n’est pas activé.</p><Button type="button" variant="outline" size="sm" onClick={() => availability.refetch()}>Vérifier la disponibilité</Button></div>}
              <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-sm font-bold uppercase tracking-widest text-gold">Informations personnelles</legend>
                <Field id="first_name" label="Prénom *" error={errors["first_name"]}>{input("first_name", { autoComplete: "given-name", maxLength: 100 })}</Field>
                <Field id="last_name" label="Nom *" error={errors["last_name"]}>{input("last_name", { autoComplete: "family-name", maxLength: 100 })}</Field>
                <Field id="birth_date" label="Date de naissance *" error={errors["birth_date"]}>{input("birth_date", { type: "date", autoComplete: "bday" })}</Field>
                <Field id="phone" label="Téléphone *" error={errors["phone"]}>{input("phone", { type: "tel", inputMode: "tel", autoComplete: "tel", placeholder: "77 123 45 67", maxLength: 30 })}</Field>
                <Field id="email" label="Email (facultatif)" error={errors["email"]}>{input("email", { type: "email", autoComplete: "email", maxLength: 254 })}</Field>
                <Field id="city" label="Ville *" error={errors["city"]}>{input("city", { autoComplete: "address-level2", maxLength: 100 })}</Field>
                <div className="sm:col-span-2"><Field id="address" label="Adresse ou quartier *" error={errors["address"]}>{input("address", { autoComplete: "street-address", maxLength: 250 })}</Field></div>
              </fieldset>
              <fieldset className="grid gap-4 sm:grid-cols-2"><legend className="mb-3 text-sm font-bold uppercase tracking-widest text-gold">Informations professionnelles</legend>
                <Field id="profession" label="Profession actuelle *" error={errors["profession"]}>{input("profession", { maxLength: 100 })}</Field>
                <Field id="experience" label="Expérience dans le transport *" error={errors["experience"]}>{input("experience", { placeholder: "Ex. : 5 ans comme chauffeur", maxLength: 250 })}</Field>
                <Field id="license_number" label="Numéro de permis *" error={errors["license_number"]}>{input("license_number", { maxLength: 80 })}</Field>
                <Field id="license_expiry" label="Date d’expiration du permis *" error={errors["license_expiry"]}>{input("license_expiry", { type: "date" })}</Field>
                <div role="radiogroup" aria-label="Possédez-vous un véhicule ?" className="space-y-1.5 sm:col-span-2"><p className="text-sm font-medium">Possédez-vous un véhicule ? *</p>
                  <div className="flex gap-2">{[["Oui", true], ["Non", false]].map(([label, value]) => <Button key={String(label)} type="button" role="radio" aria-checked={vehicle === value} variant={vehicle === value ? "default" : "outline"} className="min-h-11 flex-1 sm:flex-none" onClick={() => setVehicle(value as boolean)}>{label as string}</Button>)}</div></div>
                {vehicle && <div className="sm:col-span-2"><Field id="vehicle_type" label="Type de véhicule *" error={errors["vehicle_type"]}>{input("vehicle_type", { placeholder: "Ex. : berline, taxi, minibus", maxLength: 100 })}</Field></div>}
              </fieldset>
              <Button type="submit" size="lg" disabled={busy || !availability.data?.available} className="h-auto min-h-12 w-full whitespace-normal bg-accent py-3 text-accent-foreground hover:bg-accent/90">{busy ? "Envoi en cours…" : "Soumettre ma demande d’adhésion"}</Button>
            </form>
          </section>
        </main>
      )}
    </div>
  );
}

function Confirmation() {
  const copy = async () => {
    try { await navigator.clipboard.writeText(ADMISSION_PHONE.replace(/\s/g, "")); toast.success("Numéro copié."); }
    catch { toast.error(`Copie impossible. Numéro : ${ADMISSION_PHONE}`); }
  };
  return (
    <main className="safe-bottom mx-auto max-w-2xl px-4 py-10 sm:py-16">
      <section aria-labelledby="confirmation-title" className="overflow-hidden rounded-3xl border bg-card shadow-card">
        <div className="flag-bar h-2" />
        <div className="space-y-6 p-6 text-center sm:p-10">
          <CheckCircle2 className="mx-auto h-16 w-16 text-success" aria-hidden />
          <h1 id="confirmation-title" className="text-2xl font-bold sm:text-3xl">Demande envoyée</h1>
          <p className="text-base">Merci pour votre demande d’adhésion au GIE VIP BOK GUIS GUIS TRANSPORT SENEGAL.</p>
          <p>Pour finaliser votre demande, veuillez envoyer vos frais d’adhésion de 5 000 FCFA au trésorier du GIE :</p>
          <dl className="grid gap-3 rounded-2xl bg-navy p-5 text-left text-navy-foreground sm:grid-cols-3 sm:text-center">
            <div><dt className="text-xs uppercase opacity-70">Trésorier</dt><dd className="text-lg font-bold text-gold">{ADMISSION_TREASURER}</dd></div>
            <div><dt className="text-xs uppercase opacity-70">Téléphone</dt><dd className="break-words text-lg font-bold text-gold">{ADMISSION_PHONE}</dd></div>
            <div><dt className="text-xs uppercase opacity-70">Montant</dt><dd className="text-2xl font-extrabold text-gold">5 000 FCFA</dd></div>
          </dl>
          <p className="text-sm text-muted-foreground">Votre demande sera examinée par les administrateurs du GIE. Votre adhésion ne sera officiellement validée qu’après examen et acceptation par les responsables autorisés.</p>
          <p className="font-medium">Merci pour votre confiance et votre intérêt envers notre GIE.</p>
          <div className="grid gap-3 sm:grid-cols-2">
            <Button size="lg" className="min-h-12" onClick={copy}><Copy className="h-4 w-4" />Copier le numéro</Button>
            <Button asChild size="lg" variant="outline" className="min-h-12"><Link to="/"><Home className="h-4 w-4" />Retour à l’accueil</Link></Button>
          </div>
        </div>
      </section>
    </main>
  );
}