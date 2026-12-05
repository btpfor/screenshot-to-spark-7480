import { describe, it, expect } from "vitest";
import { savePin, checkPin, readPin, isValidPin, PIN_MAX_ATTEMPTS } from "@/lib/app-lock";

class Mem implements Storage { m = new Map<string,string>(); get length(){return this.m.size} clear(){this.m.clear()} getItem(k:string){return this.m.get(k)??null} key(i:number){return [...this.m.keys()][i]??null} removeItem(k:string){this.m.delete(k)} setItem(k:string,v:string){this.m.set(k,v)} }

describe("code d'accès à 4 chiffres", () => {
  it("n'accepte que 4 chiffres", () => {
    expect(isValidPin("1234")).toBe(true);
    expect(isValidPin("123")).toBe(false);
    expect(isValidPin("12a4")).toBe(false);
    expect(isValidPin("12345")).toBe(false);
  });
  it("rouvre avec le bon code et refuse un mauvais", async () => {
    const s = new Mem(); await savePin("u", "4821", s);
    expect(await checkPin("u", "0000", s)).toBe("wrong");
    expect(await checkPin("u", "4821", s)).toBe("ok");
    expect(s.getItem("gie-app-lock:u")).not.toContain("4821");
  });
  it("efface le code après 5 erreurs et impose la reconnexion", async () => {
    const s = new Mem(); await savePin("u", "4821", s);
    for (let i = 1; i < PIN_MAX_ATTEMPTS; i++) expect(await checkPin("u", "1111", s)).toBe("wrong");
    expect(await checkPin("u", "1111", s)).toBe("locked");
    expect(readPin("u", s)).toBeNull();
  });
});
