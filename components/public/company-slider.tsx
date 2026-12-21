"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import { Autoplay, EffectFade } from "swiper/modules";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import "swiper/css";
import "swiper/css/effect-fade";

export interface CompanySlide {
  src: string;
  alt: string;
}

/** Full-width company photo slider: endless cross-fade on autoplay, with
 *  prev/next, pause/play and dot controls. Keeps the photos' 1919×820 shape
 *  so the page doesn't jump. */
export function CompanySlider({ slides }: { slides: CompanySlide[] }) {
  const swiperRef = useRef<SwiperType | null>(null);
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(true);

  // Respect "reduce motion": start paused (the controls still work).
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      swiperRef.current?.autoplay?.stop();
      setPlaying(false);
    }
  }, []);

  if (slides.length === 0) return null;

  const togglePlay = () => {
    const autoplay = swiperRef.current?.autoplay;
    if (!autoplay) return;
    if (playing) autoplay.stop();
    else autoplay.start();
    setPlaying(!playing);
  };

  const ctrl =
    "flex h-9 w-9 items-center justify-center border border-white/25 bg-black/50 text-white/80 backdrop-blur-sm transition-colors hover:border-accent hover:text-accent";

  return (
    // No z-index here on purpose: the controls below then stack against the
    // About page's text overlay (z-10) and stay clickable above it.
    <div className="relative aspect-[1919/820] w-full" aria-roledescription="carousel" aria-label="Company photos">
      <Swiper
        modules={[Autoplay, EffectFade]}
        onSwiper={(s) => {
          swiperRef.current = s;
        }}
        onSlideChange={(s) => setActive(s.realIndex)}
        effect="fade"
        fadeEffect={{ crossFade: true }}
        loop
        speed={1200}
        autoplay={{ delay: 5000, disableOnInteraction: false }}
        className="h-full w-full"
      >
        {slides.map((s, i) => (
          <SwiperSlide key={s.src} className="relative">
            <Image
              src={s.src}
              alt={s.alt}
              fill
              sizes="100vw"
              priority={i === 0}
              unoptimized={s.src.endsWith(".svg")}
              className="object-cover"
            />
          </SwiperSlide>
        ))}
      </Swiper>

      {slides.length > 1 && (
        <div className="absolute right-3 top-3 z-20 flex items-center gap-2 md:right-6 md:top-6 md:gap-3">
          <button
            type="button"
            aria-label="Previous photo"
            className={ctrl}
            onClick={() => swiperRef.current?.slidePrev()}
          >
            <ChevronLeft size={18} />
          </button>
          <div className="flex items-center gap-1.5 px-1">
            {slides.map((s, i) => (
              <button
                key={s.src}
                type="button"
                aria-label={`Show photo ${i + 1} of ${slides.length}`}
                aria-current={i === active}
                className={`h-1.5 transition-all ${i === active ? "w-6 bg-accent" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
                onClick={() => swiperRef.current?.slideToLoop(i)}
              />
            ))}
          </div>
          <button
            type="button"
            aria-label="Next photo"
            className={ctrl}
            onClick={() => swiperRef.current?.slideNext()}
          >
            <ChevronRight size={18} />
          </button>
          <button
            type="button"
            aria-label={playing ? "Pause slideshow" : "Play slideshow"}
            aria-pressed={!playing}
            className={ctrl}
            onClick={togglePlay}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
          </button>
        </div>
      )}
    </div>
  );
}
