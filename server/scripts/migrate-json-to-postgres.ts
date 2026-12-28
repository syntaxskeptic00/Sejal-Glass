/**
 * One-time migration: import legacy server/data/*.json into PostgreSQL.
 * Safe to re-run (upserts by id).
 */
import fs from "fs";
import path from "path";
import { saveProductionToPostgres, saveUsersToPostgres, getPostgresPool } from "../lib/postgres";

function loadJSON<T>(rel: string): T {
  return JSON.parse(fs.readFileSync(path.resolve(process.cwd(), rel), "utf-8"));
}

function dedupeById<T extends { id?: string }>(arr: T[]): T[] {
  const seen = new Set<string>();
  const out: T[] = [];
  for (const x of arr) {
    const id = x?.id;
    if (!id) {
      out.push(x);
      continue;
    }
    if (seen.has(id)) continue;
    seen.add(id);
    out.push(x);
  }
  return out;
}

async function main() {
  const db = loadJSON<any>("server/data/db.json");
  const state = {
    piDatabase: dedupeById(db.piDatabase || []),
    glassItemsDatabase: dedupeById(db.glassItemsDatabase || []),
    productionHistoryDatabase: dedupeById(db.productionHistoryDatabase || []),
    rejectDatabase: dedupeById(db.rejectDatabase || []),
    reworkDatabase: dedupeById(db.reworkDatabase || []),
    notificationsDatabase: dedupeById(db.notificationsDatabase || []),
  };
  console.log("Input counts:", Object.fromEntries(Object.entries(state).map(([k, v]) => [k, (v as any[]).length])));

  const prodOk = await saveProductionToPostgres(state);
  console.log("saveProductionToPostgres ->", prodOk);

  const users = loadJSON<any[]>("server/data/users.json");
  const revoked = loadJSON<any>("server/data/revoked_users.json");
  const revokedIds = new Set<string>(revoked.userIds || []);
  const revokedUsernames = new Set<string>(revoked.usernames || []);
  const usersOk = await saveUsersToPostgres(users, revokedIds, revokedUsernames);
  console.log("saveUsersToPostgres ->", usersOk, "users:", users.length, "revokedIds:", revokedIds.size, "revokedNames:", revokedUsernames.size);

  const pool = await getPostgresPool();
  if (!pool) throw new Error("PostgreSQL pool unavailable");
  for (const t of ["pis", "glass_items", "production_history", "rejects", "reworks", "notifications", "users", "revoked_users"]) {
    const r = await pool.query(`SELECT COUNT(*)::int AS c FROM ${t}`);
    console.log(`DB ${t} =`, r.rows[0].c);
  }
  await pool.end();
}

main()
  .then(() => process.exit(0))
  .catch((e) => {
    console.error("Migration failed:", e);
    process.exit(1);
  });
