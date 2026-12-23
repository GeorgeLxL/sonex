"use client";

import { useEffect, useRef, useState } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import type { Swiper as SwiperType } from "swiper";
import { Autoplay } from "swiper/modules";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { initials } from "@/lib/utils";
import "swiper/css";

export interface TeamCard {
  name: string;
  role: string;
  avatarUrl: string | null;
  bio: string;
}

/** Leadership-style card (photo left, details right) with a larger photo. */
function MemberCard({ m }: { m: TeamCard }) {
  const photo = "h-80 w-64 max-w-full shrink-0 border border-accent/30 md:h-96 md:w-80";
  return (
    <div className="flex w-full flex-col gap-6 border border-accent/15 bg-bg p-7 sm:flex-row sm:gap-8 sm:p-8 md:gap-10">
      {m.avatarUrl ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={m.avatarUrl}
          alt={m.name}
          decoding="async"
          draggable={false}
          className={`${photo} object-cover object-top`}
        />
      ) : (
        <div className={`${photo} flex items-center justify-center font-mono text-4xl text-accent`}>
          {initials(m.name)}
        </div>
      )}
      <div className="min-w-0 sm:pt-1">
        <div className="font-display text-2xl font-medium md:text-3xl">{m.name}</div>
        <div className="mt-2 font-mono text-[0.65rem] uppercase tracking-[0.15em] text-accent">{m.role}</div>
        {m.bio && (
          <p className="mt-4 whitespace-pre-wrap text-sm font-light leading-relaxed text-muted">{m.bio}</p>
        )}
      </div>
    </div>
  );
}

/** Container-width team slider: one card at a time, sliding left/right in an
 *  endless loop, with prev/next, dots and pause/play. */
export function TeamSlider({ members }: { members: TeamCard[] }) {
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

  if (members.length === 0) return null;
  if (members.length === 1) return <MemberCard m={members[0]} />;

  const togglePlay = () => {
    const autoplay = swiperRef.current?.autoplay;
    if (!autoplay) return;
    if (playing) autoplay.stop();
    else autoplay.start();
    setPlaying(!playing);
  };

  const ctrl =
    "flex h-10 w-10 items-center justify-center border border-accent/25 bg-transparent text-muted transition-colors hover:border-accent/60 hover:text-accent";

  return (
    <div aria-roledescription="carousel" aria-label="Team members">
      <Swiper
        modules={[Autoplay]}
        onSwiper={(s) => {
          swiperRef.current = s;
        }}
        onSlideChange={(s) => setActive(s.realIndex)}
        loop
        grabCursor
        slidesPerView={1}
        spaceBetween={24}
        speed={700}
        autoplay={{ delay: 6000, disableOnInteraction: false, pauseOnMouseEnter: true }}
      >
        {members.map((m, i) => (
          // flex + auto height => every card stretches to the tallest one
          <SwiperSlide key={i} className="flex !h-auto">
            <MemberCard m={m} />
          </SwiperSlide>
        ))}
      </Swiper>

      <div className="mt-8 flex items-center justify-center gap-4">
        <button
          type="button"
          aria-label="Previous team member"
          className={ctrl}
          onClick={() => swiperRef.current?.slidePrev()}
        >
          <ChevronLeft size={18} />
        </button>
        <div className="flex items-center gap-2">
          {members.map((m, i) => (
            <button
              key={i}
              type="button"
              aria-label={`Show ${m.name}`}
              aria-current={i === active}
              className={`h-1.5 transition-all ${i === active ? "w-6 bg-accent" : "w-1.5 bg-accent/20 hover:bg-accent/40"}`}
              onClick={() => swiperRef.current?.slideToLoop(i)}
            />
          ))}
        </div>
        <button
          type="button"
          aria-label="Next team member"
          className={ctrl}
          onClick={() => swiperRef.current?.slideNext()}
        >
          <ChevronRight size={18} />
        </button>
        <button
          type="button"
          aria-label={playing ? "Pause slideshow" : "Play slideshow"}
          className={ctrl}
          onClick={togglePlay}
        >
          {playing ? <Pause size={15} /> : <Play size={15} />}
        </button>
      </div>
    </div>
  );
}
