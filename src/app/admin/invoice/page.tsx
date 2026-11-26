import { cookies } from "next/headers";
import { verifySessionToken, COOKIE_NAME } from "@/lib/adminAuth";
import AdminLogin from "../AdminLogin";
import AdminTabs from "../AdminTabs";
import InvoiceMaker from "./InvoiceMakerClient";
import { getRequest, type ClientRequest } from "@/lib/requestsStore";

export const metadata = { title: "Invoices — HexoFrames admin", robots: "noindex, nofollow" };

export default async function InvoicePage({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const store = await cookies();
  const authed = verifySessionToken(store.get(COOKIE_NAME)?.value);

  if (!authed) {
    return (
      <div className="min-h-screen bg-bg text-fg flex items-center justify-center px-6 py-16">
        <AdminLogin />
      </div>
    );
  }

  // "Make invoice" on a request links here with ?from=<request id>.
  const { from } = await searchParams;
  let prefill: ClientRequest | null = null;
  if (from) {
    try {
      prefill = await getRequest(from);
    } catch {
      prefill = null; // storage not connected — just open the normal invoice
    }
  }

  return (
    <div className="min-h-screen bg-bg text-fg px-6 sm:px-10 py-12 print:p-0 print:bg-white">
      <div className="max-w-7xl mx-auto">
        <AdminTabs active="invoice" />
        <InvoiceMaker prefill={prefill} />
      </div>
    </div>
  );
}
