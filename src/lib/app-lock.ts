// Code d'accès local à 4 chiffres : rouvre l'application sur ce téléphone uniquement.
// La connexion réelle (identifiant + mot de passe) reste la seule preuve d'identité.
export const PIN_MAX_ATTEMPTS = 5;
const key = (userId: string) => `gie-app-lock:${userId}`;
const unlockedKey = (userId: string) => `gie-app-unlocked:${userId}`;
export type StoredPin = { salt: string; hash: string; fails: number };

export const isValidPin = (pin: string) => /^\d{4}$/.test(pin);

async function digest(salt: string, pin: string) {
  const data = new TextEncoder().encode(`${salt}:${pin}`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, "0")).join("");
}

export function readPin(userId: string, storage: Storage = localStorage): StoredPin | null {
  try { const v = storage.getItem(key(userId)); return v ? (JSON.parse(v) as StoredPin) : null; } catch { return null; }
}

export async function savePin(userId: string, pin: string, storage: Storage = localStorage) {
  if (!isValidPin(pin)) throw new Error("Le code doit contenir exactement 4 chiffres.");
  const salt = crypto.randomUUID();
  storage.setItem(key(userId), JSON.stringify({ salt, hash: await digest(salt, pin), fails: 0 }));
}

export function clearPin(userId: string, storage: Storage = localStorage) { storage.removeItem(key(userId)); }

/** "ok" | "wrong" | "locked" (trop d'essais : code effacé, reconnexion obligatoire). */
export async function checkPin(userId: string, pin: string, storage: Storage = localStorage): Promise<"ok" | "wrong" | "locked"> {
  const stored = readPin(userId, storage);
  if (!stored) return "locked";
  if (isValidPin(pin) && (await digest(stored.salt, pin)) === stored.hash) {
    storage.setItem(key(userId), JSON.stringify({ ...stored, fails: 0 }));
    return "ok";
  }
  const fails = stored.fails + 1;
  if (fails >= PIN_MAX_ATTEMPTS) { clearPin(userId, storage); return "locked"; }
  storage.setItem(key(userId), JSON.stringify({ ...stored, fails }));
  return "wrong";
}

export const isUnlocked = (userId: string) => sessionStorage.getItem(unlockedKey(userId)) === "1";
export const markUnlocked = (userId: string) => sessionStorage.setItem(unlockedKey(userId), "1");
