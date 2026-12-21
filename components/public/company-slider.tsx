"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import { Autoplay, EffectFade } from "swiper/modules";
import "swiper/css";
import "swiper/css/effect-fade";

export interface CompanySlide {
  src: string;
  alt: string;
}

/** Full-width company photo slider: endless cross-fade on autoplay.
 *  Keeps the photos' 1919×820 shape, so the page doesn't jump. */
export function CompanySlider({ slides }: { slides: CompanySlide[] }) {
  const swiperRef = useRef<SwiperType | null>(null);
  const [active, setActive] = useState(0);

  if (slides.length === 0) return null;

  return (
    // No z-index here on purpose: the dots below then stack against the
    // About page's text overlay (z-10) and stay clickable above it.
    <div className="relative aspect-[1919/820] w-full">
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
        allowTouchMove={false}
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
        <div className="absolute right-4 top-4 z-20 flex items-center gap-2 md:right-6 md:top-6">
          {slides.map((s, i) => (
            <button
              key={s.src}
              type="button"
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === active}
              className={`h-1.5 transition-all ${i === active ? "w-6 bg-accent" : "w-1.5 bg-white/50 hover:bg-white/80"}`}
              onClick={() => swiperRef.current?.slideToLoop(i)}
            />
          ))}
        </div>
      )}
    </div>
  );
}
