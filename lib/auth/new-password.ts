import { dictionary } from "@zxcvbn-ts/language-common";
import { z } from "zod/v4";

const blocked = new Set(dictionary["passwords-common"]);

// Compare a normalized copy only. Never trim or normalize the secret passed to Argon2.
export const newPasswordSchema = z.string().max(128).refine(value => {
  if (value.length > 128 || Array.from(value).length < 15) return false;
  const key = value.normalize("NFKC").toLowerCase().trim();
  const sequences = ["0123456789", "abcdefghijklmnopqrstuvwxyz", "qwertyuiopasdfghjklzxcvbnm"];
  if (sequences.some(run => run.repeat(14).includes(key) ||
      Array.from(run).reverse().join("").repeat(14).includes(key))) return false;
  const base = key.replace(/[\d\W_]+$/u, "");
  return Array.from(key).length >= 15 && !blocked.has(key) && !/^(?:bitcode|password|qwerty|administrator|letmein)$/u.test(base)
    && !/^(.{1,12})\1+$/u.test(key);
});
