import { NextRequest, NextResponse } from "next/server";
import { verifySessionToken, COOKIE_NAME } from "@/lib/adminAuth";
import { deleteRequest, updateRequest, REQUEST_STATUSES, type RequestStatus } from "@/lib/requestsStore";

const authed = (request: NextRequest) => verifySessionToken(request.cookies.get(COOKIE_NAME)?.value);

/** Update a request's status and/or private note. */
export async function PATCH(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!authed(request)) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await params;
  const body = (await request.json().catch(() => ({}))) as { status?: string; note?: string };

  const patch: { status?: RequestStatus; note?: string } = {};
  if (body.status !== undefined) {
    if (!REQUEST_STATUSES.includes(body.status as RequestStatus)) {
      return NextResponse.json({ error: "Unknown status" }, { status: 400 });
    }
    patch.status = body.status as RequestStatus;
  }
  if (typeof body.note === "string") patch.note = body.note.slice(0, 4000);

  const updated = await updateRequest(id, patch);
  if (!updated) return NextResponse.json({ error: "Request not found" }, { status: 404 });
  return NextResponse.json({ ok: true, request: updated });
}

export async function DELETE(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  if (!authed(request)) return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  const { id } = await params;
  await deleteRequest(id);
  return NextResponse.json({ ok: true });
}
