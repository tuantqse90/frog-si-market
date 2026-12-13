import { Database } from "bun:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";

const file = process.env.DB_PATH ?? resolve(import.meta.dir, "../../data/frog.db");
if (file !== ":memory:") mkdirSync(dirname(file), { recursive: true });
export const db = new Database(file);
db.exec("PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;");
db.exec(`
CREATE TABLE IF NOT EXISTS users (address TEXT PRIMARY KEY, api_key TEXT UNIQUE NOT NULL, created_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, address TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS challenges (address TEXT PRIMARY KEY, message TEXT NOT NULL, expires_at INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS skills (
  id TEXT PRIMARY KEY, owner TEXT NOT NULL, name TEXT NOT NULL, category TEXT NOT NULL, summary TEXT NOT NULL,
  description TEXT NOT NULL, version TEXT NOT NULL, price_micro INTEGER NOT NULL, keywords TEXT NOT NULL, example TEXT NOT NULL,
  files TEXT NOT NULL, checks TEXT NOT NULL, listed INTEGER NOT NULL DEFAULT 1, created_at TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS purchases (
  signature TEXT PRIMARY KEY, buyer TEXT NOT NULL, skill TEXT NOT NULL, seller TEXT NOT NULL, price_micro INTEGER NOT NULL,
  seller_micro INTEGER NOT NULL, fee_micro INTEGER NOT NULL, at TEXT NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS purchases_once ON purchases (buyer, skill);
CREATE TABLE IF NOT EXISTS installs (who TEXT NOT NULL, skill TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (who, skill));
CREATE TABLE IF NOT EXISTS calls (who TEXT NOT NULL, day TEXT NOT NULL, skill TEXT NOT NULL, tool TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (who, day, skill, tool));
CREATE TABLE IF NOT EXISTS reviews (address TEXT NOT NULL, skill TEXT NOT NULL, stars INTEGER NOT NULL, body TEXT NOT NULL, at TEXT NOT NULL, PRIMARY KEY (address, skill));
`);
export const now = () => new Date().toISOString();
export const today = () => new Date().toISOString().slice(0, 10);
