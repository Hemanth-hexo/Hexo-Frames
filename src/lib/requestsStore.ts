import { randomUUID } from "crypto";
import { promises as fs } from "fs";
import path from "path";
import { Redis } from "@upstash/redis";

// Booking requests and contact messages, shown in /admin/requests.
//
// Production: Upstash Redis (Vercel → Storage → Upstash for Redis, connected
// to this project — it injects KV_REST_API_URL / KV_REST_API_TOKEN).
// Local dev without those vars: a JSON file in .data/ (gitignored), so the
// whole flow can be tried on localhost without a database.

export type RequestStatus = "new" | "contacted" | "booked" | "closed";
export const REQUEST_STATUSES: RequestStatus[] = ["new", "contacted", "booked", "closed"];

export interface RequestItem {
  item: string;
  qty: number;
  rate: number;
  amount: number;
  label: string;
  max?: number;
}

export interface ClientRequest {
  id: string;
  kind: "booking" | "message";
  createdAt: number;
  status: RequestStatus;
  name: string;
  brand?: string;
  email: string;
  phone?: string;
  instagram?: string;
  /** booking only */
  serviceId?: string;
  serviceTitle?: string;
  date?: string;
  timing?: string;
  location?: string;
  budget?: string;
  references?: string;
  items?: RequestItem[];
  total?: number | null;
  totalMax?: number | null;
  /** booking requirement, or the contact-form message */
  details?: string;
  /** your private note */
  note?: string;
}

export type NewRequest = Omit<ClientRequest, "id" | "createdAt" | "status">;

const INDEX_KEY = "requests:index"; // sorted set: score = createdAt, member = id
const itemKey = (id: string) => `requests:item:${id}`;
const MAX_LIST = 300;

function getRedis(): Redis | null {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  return url && token ? new Redis({ url, token }) : null;
}

export class StoreNotConfiguredError extends Error {
  constructor() {
    super("Request storage isn't set up (connect Upstash Redis to the Vercel project).");
  }
}

// ── Local file fallback (dev only) ──────────────────────────────────────────
const FILE = path.join(process.cwd(), ".data", "requests.json");

async function readFileStore(): Promise<ClientRequest[]> {
  try {
    return JSON.parse(await fs.readFile(FILE, "utf8")) as ClientRequest[];
  } catch {
    return [];
  }
}
async function writeFileStore(all: ClientRequest[]) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE, JSON.stringify(all, null, 2));
}

function backend(): { redis: Redis } | { file: true } {
  const redis = getRedis();
  if (redis) return { redis };
  if (process.env.NODE_ENV !== "production") return { file: true };
  throw new StoreNotConfiguredError();
}

// ── Public API ──────────────────────────────────────────────────────────────
export async function createRequest(input: NewRequest): Promise<ClientRequest> {
  const req: ClientRequest = { ...input, id: randomUUID(), createdAt: Date.now(), status: "new" };
  const b = backend();
  if ("redis" in b) {
    await b.redis.set(itemKey(req.id), req);
    await b.redis.zadd(INDEX_KEY, { score: req.createdAt, member: req.id });
  } else {
    const all = await readFileStore();
    all.push(req);
    await writeFileStore(all);
  }
  return req;
}

export async function listRequests(): Promise<ClientRequest[]> {
  const b = backend();
  if ("redis" in b) {
    const ids = await b.redis.zrange<string[]>(INDEX_KEY, 0, MAX_LIST - 1, { rev: true });
    if (ids.length === 0) return [];
    const rows = await b.redis.mget<(ClientRequest | null)[]>(...ids.map(itemKey));
    return rows.filter((r): r is ClientRequest => !!r);
  }
  return (await readFileStore()).sort((a, b) => b.createdAt - a.createdAt).slice(0, MAX_LIST);
}

export async function getRequest(id: string): Promise<ClientRequest | null> {
  const b = backend();
  if ("redis" in b) return (await b.redis.get<ClientRequest>(itemKey(id))) ?? null;
  return (await readFileStore()).find((r) => r.id === id) ?? null;
}

export async function updateRequest(
  id: string,
  patch: Partial<Pick<ClientRequest, "status" | "note">>,
): Promise<ClientRequest | null> {
  const current = await getRequest(id);
  if (!current) return null;
  const next = { ...current, ...patch };
  const b = backend();
  if ("redis" in b) {
    await b.redis.set(itemKey(id), next);
  } else {
    const all = await readFileStore();
    await writeFileStore(all.map((r) => (r.id === id ? next : r)));
  }
  return next;
}

export async function deleteRequest(id: string): Promise<void> {
  const b = backend();
  if ("redis" in b) {
    await b.redis.del(itemKey(id));
    await b.redis.zrem(INDEX_KEY, id);
  } else {
    await writeFileStore((await readFileStore()).filter((r) => r.id !== id));
  }
}

/**
 * Simple per-IP throttle against form spam: `limit` submissions per hour.
 * Returns true when the caller should be blocked. No-op without Redis.
 */
export async function isRateLimited(ip: string, limit = 8): Promise<boolean> {
  const redis = getRedis();
  if (!redis || !ip) return false;
  const key = `requests:rl:${ip}`;
  const count = await redis.incr(key);
  if (count === 1) await redis.expire(key, 3600);
  return count > limit;
}
