import Link from "next/link";

export default function AdminTabs({ active }: { active: "requests" | "invoice" | "photos" }) {
  const tab = (href: string, label: string, on: boolean) => (
    <Link
      href={href}
      className={`font-mono text-xs uppercase tracking-widest px-4 py-2 border transition-colors ${
        on ? "border-magenta text-magenta" : "border-fg/20 text-muted hover:text-cyan hover:border-cyan"
      }`}
    >
      {label}
    </Link>
  );
  return (
    <nav className="flex flex-wrap gap-3 mb-10 print:hidden">
      {tab("/admin/requests", "Requests", active === "requests")}
      {tab("/admin/invoice", "Invoices", active === "invoice")}
      {tab("/admin", "Photos", active === "photos")}
    </nav>
  );
}
