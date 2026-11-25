import type { Metadata } from "next";
import Nav from "@/components/Nav";
import BookingForm from "@/components/BookingForm";
import { services } from "@/data/services";
import { worldCategories } from "@/data/categories";

// Up to 4 example photos per service, from the gallery category it points at.
const examples = Object.fromEntries(
  services.map((s) => {
    const photos = worldCategories.find((c) => c.id === s.galleryCategory)?.photos ?? [];
    const picks = photos.length <= 4 ? photos : [0, 1, 2, 3].map((i) => photos[Math.floor((i * photos.length) / 4)]);
    return [s.id, picks.map((p) => ({ src: p.src, title: p.title }))];
  }),
);

export const metadata: Metadata = {
  title: "Book a shoot — HexoFrames",
  description:
    "Get an instant estimate and send your shoot requirements to Hemanth Sarode — cafés, events, automotive, portraits, brands and reels in Bengaluru.",
};

export default async function BookPage({ searchParams }: { searchParams: Promise<{ service?: string }> }) {
  const { service } = await searchParams;
  const initialService = services.some((s) => s.id === service) ? service! : services[0].id;

  return (
    <div className="bg-bg text-fg min-h-screen">
      <Nav />
      <main className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 pt-32 sm:pt-40 pb-24">
        <span className="font-mono text-xs uppercase tracking-[0.25em] text-cyan">Book a shoot</span>
        <h1 className="font-display text-5xl sm:text-7xl mt-4 uppercase leading-[0.95]">
          Tell me what<br />
          <span className="text-magenta">you need.</span>
        </h1>
        <p className="text-fg/65 mt-6 max-w-xl leading-relaxed">
          Fill in your requirement and you&rsquo;ll see an estimate straight away. I&rsquo;ll confirm the final
          quote and availability, usually within a day — or follow up on Instagram if that&rsquo;s easier.
        </p>
        <BookingForm initialService={initialService} examples={examples} />
      </main>
    </div>
  );
}
