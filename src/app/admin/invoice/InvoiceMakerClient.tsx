"use client";

import dynamic from "next/dynamic";

// Client-only: the invoice maker keeps drafts in localStorage, which doesn't
// exist during server rendering.
const InvoiceMaker = dynamic(() => import("./InvoiceMaker"), {
  ssr: false,
  loading: () => <p className="font-mono text-xs text-muted">Loading invoice…</p>,
});

export default InvoiceMaker;
