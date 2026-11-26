import Image from "next/image";
import Link from "next/link";
import Nav from "@/components/Nav";
import ContactForm from "@/components/ContactForm";
import { worldCategories } from "@/data/categories";
import { services, processSteps, formatINR, formatRange, INSTAGRAM_DM_URL, INSTAGRAM_HANDLE, CONTACT_EMAIL } from "@/data/services";

const workCategories = worldCategories.filter((cat) => cat.photos.length > 0);
const totalFrames = workCategories.reduce((sum, cat) => sum + cat.photos.length, 0);
// A genuinely widescreen frame with real color and energy, and — unlike a
// motion-blur artistic shot — one that reads instantly as "DJ setup" at a
// glance: the whole point of a hero image.
const heroPhoto = workCategories.find((cat) => cat.id === "concert")!.photos.find((p) => p.id === "conc-11")!;

// Tailwind's build-time scanner can't see inside a template literal like
// `text-${accent}` — it needs the full class name written out somewhere in
// the source to generate it, so the per-category accent is a lookup of
// complete, static class strings rather than a string built at runtime.
const SERVICE_ACCENT = {
  magenta: { text: "text-magenta", bar: "bg-magenta" },
  cyan: { text: "text-cyan", bar: "bg-cyan" },
  amber: { text: "text-amber", bar: "bg-amber" },
} as const;

/** A few evenly spread photos from a gallery category, for a service card's example strip. */
function examplePhotos(categoryId: string | undefined, count: number) {
  const photos = workCategories.find((c) => c.id === categoryId)?.photos ?? [];
  if (photos.length <= count) return photos;
  return Array.from({ length: count }, (_, i) => photos[Math.floor((i * photos.length) / count)]);
}

const ACCENTS = [
  { text: "text-magenta", bar: "bg-magenta" },
  { text: "text-cyan", bar: "bg-cyan" },
  { text: "text-amber", bar: "bg-amber" },
] as const;

export default function HomePage() {
  return (
    <div className="bg-bg text-fg">
      <Nav />

      {/* Hero */}
      <section className="theme-dark relative h-[100svh] min-h-[600px] w-full overflow-hidden bg-bg">
        <Image src={heroPhoto.src} alt={heroPhoto.title} fill priority sizes="100vw" className="object-cover object-center" />
        <div className="absolute inset-0 bg-gradient-to-t from-bg from-10% via-bg/50 via-40% to-transparent" />

        <div className="relative z-10 flex h-full flex-col justify-end px-6 sm:px-12 lg:px-20 pb-20 sm:pb-28 max-w-4xl">
          <span className="font-mono text-[0.7rem] sm:text-xs uppercase tracking-[0.25em] text-cyan mb-5 animate-riseIn">
            Photographer &amp; Videographer — Bengaluru, India
          </span>
          <h1 className="font-display text-fg text-[3.25rem] sm:text-[6.5rem] leading-[0.9] uppercase animate-riseIn [animation-delay:80ms]">
            Hemanth<br />
            <span className="text-magenta">Sarode</span>
          </h1>
          <p className="mt-7 font-sans text-fg/75 text-sm sm:text-lg max-w-md leading-relaxed animate-riseIn [animation-delay:160ms]">
            Wildlife, automotive heritage, live music, and street work — shot on a Sony a6400,
            {" "}{totalFrames} frames and counting.
          </p>
          <div className="mt-10 flex items-center gap-7 animate-riseIn [animation-delay:240ms]">
            <a href="#work" className="font-mono text-xs uppercase tracking-widest px-7 py-4 bg-magenta text-bg font-bold hover:bg-cyan transition-colors">
              View the work
            </a>
            <Link href="/book" className="font-mono text-xs uppercase tracking-widest text-fg/80 hover:text-cyan transition-colors">
              Book a shoot →
            </Link>
          </div>
        </div>
      </section>

      {/* Work */}
      <section id="work" className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 py-24 sm:py-32 scroll-mt-16">
        <div className="mb-16 sm:mb-20">
          <span className="font-mono text-xs uppercase tracking-[0.25em] text-magenta">
            Selected work · {totalFrames} frames
          </span>
          <h2 className="font-display text-4xl sm:text-6xl mt-4 uppercase leading-[1.05]">
            Ways of paying attention.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8 sm:gap-10">
          {workCategories.map((cat, i) => {
            const accent = ACCENTS[i % ACCENTS.length];
            return (
              <Link
                key={cat.id}
                href={`/gallery?category=${cat.id}`}
                className={`group relative overflow-hidden bg-bg-raised block ${i === 0 ? "sm:col-span-2 aspect-[16/9]" : "aspect-[4/3]"}`}
              >
                <Image
                  src={cat.photos[0].src}
                  alt={cat.title}
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  className="object-cover object-center group-hover:scale-[1.04] transition-transform duration-500 ease-out"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-bg from-5% via-bg/20 via-35% to-transparent" />
                <div className={`absolute left-0 top-0 h-1 w-12 ${accent.bar}`} />
                <div className="absolute left-0 bottom-0 right-0 p-6 sm:p-9">
                  <span className={`font-mono text-[0.65rem] uppercase tracking-[0.2em] ${accent.text} block mb-2 font-bold`}>
                    {cat.photos.length} {cat.photos.length === 1 ? "frame" : "frames"}
                  </span>
                  <h3 className="font-display text-fg text-3xl sm:text-4xl uppercase leading-none">{cat.title}</h3>
                  <p className="font-sans text-fg/65 text-xs sm:text-sm mt-2.5 max-w-xs">{cat.subtitle}</p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Services & pricing */}
      <section id="services" className="border-t border-fg/10 bg-bg-raised scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 py-24 sm:py-32">
          <div className="mb-14 sm:mb-16 flex flex-col sm:flex-row sm:items-end justify-between gap-6">
            <div>
              <span className="font-mono text-xs uppercase tracking-[0.25em] text-cyan">Services &amp; pricing</span>
              <h2 className="font-display text-4xl sm:text-6xl mt-4 uppercase leading-[1.05]">What I shoot.</h2>
            </div>
            <p className="text-fg/65 text-sm max-w-sm leading-relaxed">
              Simple pricing — pick what you need, send your requirement, and I&rsquo;ll confirm the final
              quote.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {services.map((service) => {
              const accent = SERVICE_ACCENT[service.accent];
              return (
                <div key={service.id} className="relative bg-bg border border-fg/10 p-7 flex flex-col">
                  <div className={`absolute left-0 top-0 h-1 w-12 ${accent.bar}`} />
                  <h3 className="font-display text-2xl uppercase leading-tight">{service.title}</h3>
                  <p className="text-fg/65 text-sm mt-3 leading-relaxed">{service.blurb}</p>
                  {service.galleryCategory && examplePhotos(service.galleryCategory, 3).length > 0 && (
                    <Link href={`/gallery?category=${service.galleryCategory}`} className="group mt-5 block" aria-label={`See ${service.title} work`}>
                      <div className="grid grid-cols-3 gap-1.5">
                        {examplePhotos(service.galleryCategory, 3).map((photo) => (
                          <div key={photo.id} className="relative aspect-square overflow-hidden bg-bg-raised">
                            <Image
                              src={photo.src}
                              alt={photo.title}
                              fill
                              sizes="120px"
                              className="object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          </div>
                        ))}
                      </div>
                      <span className="font-mono text-[0.65rem] uppercase tracking-widest text-muted group-hover:text-cyan transition-colors mt-2 inline-block">
                        See the work →
                      </span>
                    </Link>
                  )}
                  <ul className="mt-6 space-y-2 font-mono text-xs text-fg/80">
                    {service.includes.map((item) => (
                      <li key={item} className="flex gap-2">
                        <span className={accent.text}>+</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                  <dl className="mt-auto pt-8 space-y-2.5">
                    {service.pricing.kind === "units" &&
                      service.pricing.units.map((u) => (
                        <div key={u.id} className="flex items-baseline justify-between gap-3 border-b border-fg/10 pb-2">
                          <dt className="text-sm text-fg/80">{u.label}</dt>
                          <dd className="font-mono text-sm whitespace-nowrap">
                            <span className={`font-bold ${accent.text}`}>{formatINR(u.rate)}</span>
                            {u.per && <span className="text-muted"> / {u.per}</span>}
                          </dd>
                        </div>
                      ))}
                    {service.pricing.kind === "tiers" &&
                      service.pricing.tiers.map((t) => (
                        <div key={t.id} className="flex items-baseline justify-between gap-3 border-b border-fg/10 pb-2">
                          <dt className="text-sm text-fg/80">
                            {t.label}
                            <span className="block text-[0.7rem] text-muted">{t.description}</span>
                          </dt>
                          <dd className={`font-mono text-sm font-bold whitespace-nowrap ${accent.text}`}>{formatRange(t.min, t.max)}</dd>
                        </div>
                      ))}
                    {service.pricing.kind === "custom" && (
                      <div className="border-b border-fg/10 pb-2">
                        <dd className={`font-display text-2xl uppercase ${accent.text}`}>Quote on request</dd>
                      </div>
                    )}
                  </dl>
                  <div className="pt-6 flex justify-end">
                    <Link
                      href={`/book?service=${service.id}`}
                      className="font-mono text-[0.7rem] uppercase tracking-widest border-b border-fg/30 hover:border-cyan hover:text-cyan pb-1 transition-colors"
                    >
                      Get a quote →
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Process */}
      <section id="process" className="border-t border-fg/10 bg-bg scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 py-24 sm:py-32">
          <span className="font-mono text-xs uppercase tracking-[0.25em] text-amber">How I shoot</span>
          <h2 className="font-display text-4xl sm:text-6xl mt-4 mb-14 sm:mb-16 uppercase leading-[1.05]">
            From brief to delivery.
          </h2>
          <ol className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-10 lg:gap-8">
            {processSteps.map((step, i) => (
              <li key={step.title} className="border-t border-fg/15 pt-6">
                <span className="font-mono text-xs text-magenta font-bold">{String(i + 1).padStart(2, "0")}</span>
                <h3 className="font-display text-2xl uppercase mt-2">{step.title}</h3>
                <p className="text-fg/65 text-sm mt-3 leading-relaxed">{step.body}</p>
              </li>
            ))}
          </ol>
          <div className="mt-16 flex flex-wrap items-center gap-6">
            <Link href="/book" className="font-mono text-xs uppercase tracking-widest px-7 py-4 bg-magenta text-bg font-bold hover:bg-cyan transition-colors">
              Book a shoot
            </Link>
            <a
              href={INSTAGRAM_DM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-xs uppercase tracking-widest text-fg/80 hover:text-cyan transition-colors"
            >
              Or DM me on Instagram ↗
            </a>
          </div>
        </div>
      </section>

      {/* About */}
      <section id="about" className="border-t border-fg/10 scroll-mt-16 bg-bg-raised">
        <div className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 py-24 sm:py-32 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20 items-center">
          <div className="relative aspect-video w-full overflow-hidden order-2 md:order-1">
            <Image
              src={workCategories.find((c) => c.id === "cars")!.photos[1].src}
              alt="Hemanth Sarode's work"
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover object-center"
            />
          </div>
          <div className="order-1 md:order-2">
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-amber">About</span>
            <h2 className="font-display text-4xl sm:text-5xl mt-4 mb-6 uppercase leading-[1.05]">
              Contrast, mostly.
            </h2>
            <p className="text-fg/75 leading-relaxed mb-4">
              HexoFrames is built around a single interest: the contrast between the smooth,
              geometric craftsmanship of human engineering and the raw, unpredictable beauty of
              the natural world. Two passions, one lens — vintage automotive detail and wildlife
              safari work, with live music and street photography shot along the way.
            </p>
            <p className="text-fg/75 leading-relaxed">
              Based in Bengaluru, India — available for shoots and collaborations across the
              country.
            </p>
            <div className="mt-10 font-mono text-xs text-muted border-t border-fg/10 pt-6 grid grid-cols-2 gap-y-3 max-w-xs">
              <span className="uppercase tracking-widest">Camera</span>
              <span className="text-fg font-bold">Sony α6400</span>
              <span className="uppercase tracking-widest">Frames shot</span>
              <span className="text-fg font-bold">{totalFrames}+</span>
              <span className="uppercase tracking-widest">Based in</span>
              <span className="text-fg font-bold">Bengaluru, IN</span>
            </div>
          </div>
        </div>
      </section>

      {/* Contact */}
      <section id="contact" className="border-t border-fg/10 bg-bg scroll-mt-16">
        <div className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 py-24 sm:py-32 grid grid-cols-1 md:grid-cols-2 gap-12 md:gap-20">
          <div>
            <span className="font-mono text-xs uppercase tracking-[0.25em] text-magenta">
              Let&rsquo;s create together
            </span>
            <h2 className="font-display text-4xl sm:text-6xl mt-4 uppercase leading-[1.05]">
              Inquiries &amp; collaborations.
            </h2>
            <div className="flex flex-col gap-3 font-mono text-sm mt-8">
              <a href={`mailto:${CONTACT_EMAIL}`} className="border-b border-cyan/40 hover:border-cyan hover:text-cyan pb-1.5 transition-colors w-fit">
                {CONTACT_EMAIL}
              </a>
              <a
                href={INSTAGRAM_DM_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="border-b border-cyan/40 hover:border-cyan hover:text-cyan pb-1.5 transition-colors w-fit"
              >
                DM @{INSTAGRAM_HANDLE} on Instagram ↗
              </a>
            </div>
            <p className="text-fg/60 text-sm mt-8 max-w-sm leading-relaxed">
              Planning a paid shoot? The{" "}
              <Link href="/book" className="text-cyan hover:underline">booking page</Link>{" "}
              shows an instant estimate and sends me everything I need to quote you.
            </p>
          </div>
          <ContactForm />
        </div>
        <div className="max-w-6xl mx-auto px-6 sm:px-12 lg:px-20 pb-10 flex flex-col sm:flex-row justify-between gap-2 font-mono text-[0.65rem] text-muted uppercase tracking-widest">
          <span>© {new Date().getFullYear()} HexoFrames</span>
          <span>Shot on Sony α6400 · Bengaluru, India</span>
        </div>
      </section>
    </div>
  );
}
