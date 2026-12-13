import { useNavigate } from "@tanstack/react-router";
import { AppDownloadButtons } from "./AppDownloadButtons";
import { PhoneMockup } from "./PhoneMockup";
import { SearchBar } from "./SearchBar";
import { container, pill } from "@/lib/design-system";

export function HeroSection() {
  const navigate = useNavigate();

  return (
    <section className="relative overflow-hidden pb-14 pt-8 sm:pt-14 lg:pb-24 lg:pt-16">
      <span className="brand-blob animate-float-slow left-1/2 top-0 size-[320px] -translate-x-1/2 rounded-full bg-accent sm:size-[420px] sm:translate-x-0" />
      <span className="brand-blob right-0 top-24 size-[260px] rounded-full bg-[#dfe7ff] sm:size-[360px]" />

      <div className={`${container} relative grid items-center gap-10 lg:grid-cols-2 lg:gap-12`}>
        <div className="mx-auto max-w-xl text-center lg:mx-0 lg:max-w-none lg:text-left">
          <span className={pill}>
            <span className="size-2 rounded-full bg-brand" aria-hidden="true" />
            Now live in Latur
          </span>

          <h1 className="mt-5 text-3xl font-extrabold leading-[1.1] sm:mt-6 sm:text-5xl lg:text-6xl">
            20-min delivery + <span className="text-gradient-animated">trusted home services.</span>
          </h1>

          <p className="mx-auto mt-4 max-w-md text-sm text-muted-foreground sm:mt-5 sm:text-base lg:mx-0">
            From fresh groceries to reliable plumbers. NextNab connects you to Latur&rsquo;s best
            local providers instantly.
          </p>

          <div className="mt-7 flex justify-center sm:mt-8 lg:justify-start">
            <SearchBar
              onSearch={(query) => {
                void navigate({ to: "/search", search: { q: query, mode: "grocery" } });
              }}
            />
          </div>

          <AppDownloadButtons className="mt-6 justify-center sm:mt-7 lg:justify-start" />
        </div>

        <div className="relative mx-auto w-full max-w-[340px] sm:max-w-[380px] lg:max-w-none">
          <span
            aria-hidden="true"
            className="animate-nn-float absolute left-0 top-8 z-10 hidden rounded-2xl border border-border/60 bg-card/90 px-3.5 py-2 text-xs font-bold text-foreground shadow-card backdrop-blur sm:block"
          >
            ⚡ Arriving in 18 min
          </span>
          <span
            aria-hidden="true"
            className="animate-nn-float-slow absolute bottom-16 right-0 z-10 hidden rounded-2xl border border-border/60 bg-card/90 px-3.5 py-2 text-xs font-bold text-foreground shadow-card backdrop-blur sm:block"
          >
            ★ 4.9 · 2,300+ orders
          </span>
          <div className="animate-nn-float-slow">
            <PhoneMockup />
          </div>
        </div>
      </div>
    </section>
  );
}
