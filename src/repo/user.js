import { createHash } from "node:crypto";
import bcrypt from "bcrypt";
import db from "../db/knex/knex.js";

// Digest first so bcrypt covers passwords longer than its 72-byte input limit.
function digest(password) {
  return createHash("sha256").update(password).digest("base64");
}

export async function insertUser({ id, email, name, picture, password }) {
  const passwordHash = password ? await bcrypt.hash(digest(password), 12) : null;
  return db.transaction(async (trx) => {
    const created = await trx("cred").insert({ email, password_hash: passwordHash }).onConflict("email").ignore().returning("email");
    if (password && !created.length)
      return false;

    await trx("user").insert({ ...(id && { id }), email, name, ...(picture && { picture }) }).onConflict("email").ignore();
    return true;
  });
}

export function getUserInfoByEmail(email) {
  return db("user").where({ email }).first();
}

export async function checkEmailPassword(email, password) {
  const cred = await db("cred").where({ email }).first("password_hash");
  return { valid: Boolean(cred?.password_hash) && await bcrypt.compare(digest(password), cred.password_hash) };
}

export async function updatePassword(email, newPassword) {
  await db("cred").where({ email }).update({ password_hash: await bcrypt.hash(digest(newPassword), 12) });
}
