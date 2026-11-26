import { cookies } from "next/headers";
import { verifySessionToken, COOKIE_NAME } from "@/lib/adminAuth";
import { listRequests, StoreNotConfiguredError, type ClientRequest } from "@/lib/requestsStore";
import AdminLogin from "../AdminLogin";
import AdminTabs from "../AdminTabs";
import RequestsInbox from "./RequestsInbox";

export const metadata = { title: "Requests — HexoFrames admin", robots: "noindex, nofollow" };

export default async function RequestsPage({ searchParams }: { searchParams: Promise<{ id?: string }> }) {
  const store = await cookies();
  if (!verifySessionToken(store.get(COOKIE_NAME)?.value)) {
    return (
      <div className="min-h-screen bg-bg text-fg flex items-center justify-center px-6 py-16">
        <AdminLogin />
      </div>
    );
  }

  const { id } = await searchParams;
  let requests: ClientRequest[] = [];
  let setupNeeded = false;
  try {
    requests = await listRequests();
  } catch (error) {
    if (error instanceof StoreNotConfiguredError) setupNeeded = true;
    else throw error;
  }

  return (
    <div className="min-h-screen bg-bg text-fg px-5 sm:px-10 py-12">
      <div className="max-w-6xl mx-auto">
        <AdminTabs active="requests" />
        {setupNeeded ? (
          <div className="border border-amber/40 bg-amber/10 p-6 max-w-xl">
            <h1 className="font-display text-2xl uppercase">Storage not connected yet</h1>
            <p className="text-fg/75 text-sm mt-3 leading-relaxed">
              In Vercel, open this project → <b>Storage</b> → <b>Create Database</b> → <b>Upstash for Redis</b> (free) and
              connect it to this project, then redeploy. Booking requests and messages will appear here.
            </p>
          </div>
        ) : (
          <RequestsInbox requests={requests} initialId={id} />
        )}
      </div>
    </div>
  );
}
