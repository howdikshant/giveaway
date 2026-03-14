import Image from "next/image";

export default function HomeHeroStatic() {
  return (
    <section
      data-hero-container
      className="relative flex min-h-screen w-full flex-col items-center justify-center overflow-hidden"
    >
      <div
        data-hero-title
        className="relative z-10 flex flex-col items-center justify-center px-4 text-center"
      >
        <div className="mb-4">
          <Image
            src="/white_logo_hero.webp"
            alt="SAVĀRA Chronosync"
            width={1200}
            height={480}
            priority
            fetchPriority="high"
            sizes="(max-width: 640px) 85vw, (max-width: 1024px) 72vw, 64vw"
            className="h-34 w-auto sm:h-40 md:h-48 lg:h-64 xl:h-80"
            style={{
              filter: "drop-shadow(0 0 50px rgba(230, 81, 0, 0.35))",
            }}
          />
        </div>
        <div
          id="hero-countdown"
          className="mt-4 flex w-full items-center justify-center"
          style={{ minHeight: "2.25rem" }}
        />
      </div>
    </section>
  );
}
