import { useEffect, useState, type ReactNode } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { Lock, Eye, EyeOff } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Logo } from "@/components/Logo";
import { checkPin, isUnlocked, isValidPin, markUnlocked, readPin, savePin, PIN_MAX_ATTEMPTS } from "@/lib/app-lock";

const OFFER_KEY = "gie-app-lock-offered";

function PinInput({ id, value, onChange, show }: { id: string; value: string; onChange: (v: string) => void; show: boolean }) {
  return <Input id={id} type={show ? "text" : "password"} inputMode="numeric" autoComplete="off" maxLength={4} pattern="\d{4}"
    value={value} onChange={e => onChange(e.target.value.replace(/\D/g, "").slice(0, 4))}
    className="h-14 text-center text-2xl tracking-[0.6em]" />;
}

export function AppLock({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const path = useRouterState({ select: s => s.location.pathname });
  const [userId, setUserId] = useState<string | null>(null);
  const [locked, setLocked] = useState(false);
  const [offer, setOffer] = useState(false);
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [show, setShow] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      const id = data.user?.id; if (!id) return;
      setUserId(id);
      if (readPin(id)) setLocked(!isUnlocked(id));
      else { markUnlocked(id); if (!sessionStorage.getItem(OFFER_KEY)) setOffer(true); }
    });
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    navigate({ to: "/auth" });
  };

  const unlock = async (e: React.FormEvent) => {
    e.preventDefault(); if (!userId || busy) return;
    setBusy(true);
    const r = await checkPin(userId, pin);
    setBusy(false); setPin("");
    if (r === "ok") { markUnlocked(userId); setLocked(false); setError(""); return; }
    if (r === "locked") { await signOut(); return; }
    const left = PIN_MAX_ATTEMPTS - (readPin(userId)?.fails ?? 0);
    setError(`Code incorrect. Il vous reste ${left} essai${left > 1 ? "s" : ""}.`);
  };

  const create = async (e: React.FormEvent) => {
    e.preventDefault(); if (!userId) return;
    if (!isValidPin(pin)) return setError("Le code doit contenir exactement 4 chiffres.");
    if (pin !== confirm) return setError("Les deux codes ne sont pas identiques.");
    await savePin(userId, pin); markUnlocked(userId);
    sessionStorage.setItem(OFFER_KEY, "1"); setOffer(false); setPin(""); setConfirm(""); setError("");
  };
  const later = () => { sessionStorage.setItem(OFFER_KEY, "1"); setOffer(false); setPin(""); setConfirm(""); setError(""); };

  if (locked) return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10">
      <form onSubmit={unlock} className="w-full max-w-sm space-y-6 rounded-2xl border bg-card p-6 text-center shadow-card sm:p-8">
        <div className="flex justify-center"><Logo /></div>
        <div><Lock className="mx-auto h-7 w-7 text-gold" aria-hidden /><h1 className="mt-3 text-xl font-bold">Saisissez votre code</h1>
          <p className="mt-1 text-sm text-muted-foreground">Code à 4 chiffres de ce téléphone.</p></div>
        <div className="space-y-2 text-left"><Label htmlFor="unlock-pin" className="sr-only">Code à 4 chiffres</Label>
          <div className="relative"><PinInput id="unlock-pin" value={pin} onChange={setPin} show={show} />
            <button type="button" onClick={() => setShow(s => !s)} aria-label={show ? "Masquer le code" : "Afficher le code"} className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center text-muted-foreground">{show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}</button></div>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}</div>
        <Button type="submit" className="h-11 w-full" disabled={pin.length !== 4 || busy}>Ouvrir</Button>
        <button type="button" onClick={() => signOut()} className="min-h-11 text-sm font-medium text-primary underline-offset-4 hover:underline">Code oublié ? Se connecter avec le mot de passe</button>
      </form>
    </main>
  );

  return <>
    {children}
    <Dialog open={offer && !path.includes("changer-mot-de-passe")} onOpenChange={o => { if (!o) later(); }}>
      <DialogContent className="max-w-sm">
        <form onSubmit={create} className="space-y-4">
          <DialogHeader><DialogTitle>Accès rapide avec un code</DialogTitle>
            <DialogDescription>Choisissez un code à 4 chiffres pour rouvrir l’application sur ce téléphone sans retaper votre mot de passe.</DialogDescription></DialogHeader>
          <div className="space-y-1.5"><Label htmlFor="new-pin">Nouveau code</Label><PinInput id="new-pin" value={pin} onChange={setPin} show={show} /></div>
          <div className="space-y-1.5"><Label htmlFor="confirm-pin">Confirmer le code</Label><PinInput id="confirm-pin" value={confirm} onChange={setConfirm} show={show} /></div>
          <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={show} onChange={e => setShow(e.target.checked)} />Afficher les codes</label>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter className="gap-2"><Button type="button" variant="outline" onClick={later}>Plus tard</Button><Button type="submit">Enregistrer le code</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  </>;
}
