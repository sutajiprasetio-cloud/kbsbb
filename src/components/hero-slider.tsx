import { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { ChevronLeft, ChevronRight, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SafeImage, useMediaUrl, useSignedMediaUrl } from "@/components/safe-image";
import { useTable } from "@/lib/public-data";

const AUTOPLAY_MS = 5000;
const SWIPE_THRESHOLD = 45;

type Slide = {
  id: string;
  image_url?: string | null;
  title?: string | null;
  subtitle?: string | null;
  cta_label?: string | null;
  cta_href?: string | null;
  display_mode?: string | null;
};

const text = (v?: string | null) => (v ?? "").trim();

/** True when the stored media value points at a video file. */
export const isVideoMedia = (v?: string | null) =>
  /\.(mp4|webm|ogg|ogv|mov|m4v)(\?|#|$)/i.test((v ?? "").trim());

/** Frame sizing shared by the slider and its empty state. */
const FRAME =
  "relative mx-auto w-[95%] md:w-[80%] max-w-[1400px] overflow-hidden rounded-[20px] shadow-xl";
const FRAME_H = "h-[200px] md:h-[400px] lg:h-[500px]";

function Slide({
  slide,
  active,
  eager,
  onEnded,
}: {
  slide: Slide;
  active: boolean;
  eager: boolean;
  onEnded: () => void;
}) {
  const video = isVideoMedia(slide.image_url);
  const imageUrl = useMediaUrl(slide.image_url);
  const videoUrl = useSignedMediaUrl(slide.image_url);
  const url = video ? videoUrl : imageUrl;
  const mode = text(slide.display_mode) || "cover";
  const fit = mode === "contain" ? "object-contain" : mode === "fill" ? "object-fill" : "object-cover";
  const videoRef = useRef<HTMLVideoElement>(null);

  // Restart the clip whenever its slide becomes active; pause it otherwise.
  useEffect(() => {
    const el = videoRef.current;
    if (!video || !el) return;
    if (active) {
      el.currentTime = 0;
      void el.play().catch(() => {});
    } else {
      el.pause();
    }
  }, [active, video, url]);

  return (
    <div
      aria-hidden={!active}
      className={`absolute inset-0 transition-opacity duration-700 ease-out ${
        active ? "opacity-100" : "pointer-events-none opacity-0"
      }`}
    >
      {/* Blurred fill so portrait/square media never crop or letterbox awkwardly */}
      {mode === "contain" && url && (
        <div
          className="absolute inset-0 scale-110 bg-cover bg-center"
          style={
            video
              ? undefined
              : { backgroundImage: `url("${url}")`, filter: "blur(20px)", opacity: 0.3 }
          }
          aria-hidden
        />
      )}
      {video ? (
        videoUrl ? (
          <video
            ref={videoRef}
            key={videoUrl}
            src={videoUrl}
            muted
            playsInline
            autoPlay={active}
            controls={false}
            preload="auto"
            onEnded={() => active && onEnded()}
            onError={() => active && onEnded()}
            className={`absolute inset-0 h-full w-full object-center ${fit}`}
          />
        ) : (
          <div className="absolute inset-0 bg-muted" aria-hidden />
        )
      ) : (
        <SafeImage
          src={slide.image_url}
          alt={text(slide.title) || "Kegiatan KBSBB"}
          loading={eager ? "eager" : "lazy"}
          className={`absolute inset-0 h-full w-full object-center ${fit}`}
        />
      )}
    </div>
  );
}


export function HeroSlider({ compactBottom = false }: { compactBottom?: boolean }) {
  const slides = useTable<Slide>("hero_slides", {
    filter: (q) => q.eq("is_active", true),
    order: { column: "sort_order", ascending: true },
  });
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);

  const count = slides?.length ?? 0;
  const go = useCallback(
    (step: number) => setIndex((v) => (count ? (v + step + count) % count : 0)),
    [count],
  );

  // Timed autoplay for images only — video slides advance when the clip ends.
  const currentIsVideo = isVideoMedia(slides?.[index]?.image_url);
  useEffect(() => {
    if (count < 2 || paused || currentIsVideo) return;
    const t = setTimeout(() => setIndex((v) => (v + 1) % count), AUTOPLAY_MS);
    return () => clearTimeout(t);
  }, [count, paused, currentIsVideo, index]);


  if (!slides || count === 0) {
    return (
      <section className={compactBottom ? "pt-10 pb-2 md:pt-14 md:pb-4" : "py-10 md:py-14"}>
        <div className={`${FRAME} ${FRAME_H} gradient-brand`}>
          <div className="flex h-full flex-col items-center justify-center px-6 text-center text-white">
            <h1 className="text-3xl font-extrabold tracking-tight md:text-5xl">KBSBB</h1>
            <p className="mt-3 max-w-md text-sm text-white/85 md:text-base">
              {slides ? "Belum ada slide yang dipublikasikan." : ""}
            </p>
            <Link to="/donasi" className="mt-6">
              <Button size="lg" className="gap-2 rounded-full bg-white px-7 text-primary hover:bg-white/90">
                <Heart className="h-4 w-4 fill-current" /> Donasi Sekarang
              </Button>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const cur = slides[Math.min(index, count - 1)];
  const title = text(cur.title);
  const subtitle = text(cur.subtitle);
  const ctaLabel = text(cur.cta_label);
  const ctaHref = text(cur.cta_href);
  const hasCta = Boolean(ctaLabel && ctaHref);
  const hasText = Boolean(title || subtitle || hasCta);

  return (
    <section className={compactBottom ? "pt-10 pb-2 md:pt-14 md:pb-4" : "py-10 md:py-14"}>
      <div
        className={`${FRAME} ${FRAME_H} touch-pan-y select-none bg-muted`}
        role="region"
        aria-roledescription="carousel"
        aria-label="Sorotan KBSBB"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") go(-1);
          if (e.key === "ArrowRight") go(1);
        }}
        onMouseEnter={() => setPaused(true)}
        onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)}
        onBlur={() => setPaused(false)}
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
          setPaused(true);
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          setPaused(false);
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) > SWIPE_THRESHOLD && Math.abs(dx) > Math.abs(dy)) go(dx < 0 ? 1 : -1);
        }}
      >
        {slides.map((s, idx) => (
          <Slide key={s.id} slide={s} active={idx === index} eager={idx === 0} onEnded={() => go(1)} />
        ))}

        {hasText && (
          <div className="absolute inset-0 bg-green-900/10" aria-hidden />
        )}

        {hasText && (
          <div className="absolute inset-0 flex items-center px-6 md:px-12">
            <div
              key={index}
              className="animate-fade-up w-full max-w-[500px] text-center text-white sm:text-left"
            >
              {title && (
                <h1
                  className="font-extrabold leading-tight tracking-tight drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]"
                  style={{ fontSize: "clamp(28px, 4vw, 48px)" }}
                >
                  {title}
                </h1>
              )}
              {subtitle && (
                <p
                  className="mt-3 text-white/95 drop-shadow-[0_2px_8px_rgba(0,0,0,0.5)]"
                  style={{ fontSize: "clamp(14px, 2vw, 18px)" }}
                >
                  {subtitle}
                </p>
              )}
              {hasCta && (
                <a href={ctaHref} className="mt-6 inline-block">
                  <Button
                    size="lg"
                    className="gap-2 rounded-full px-7 shadow-glow transition-transform duration-300 hover:-translate-y-0.5 hover:scale-[1.03]"
                  >
                    <Heart className="h-4 w-4 fill-current" /> {ctaLabel}
                  </Button>
                </a>
              )}
            </div>
          </div>
        )}

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              aria-label="Slide sebelumnya"
              className="absolute left-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-primary shadow-lg transition-transform hover:scale-105 sm:grid"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              aria-label="Slide berikutnya"
              className="absolute right-4 top-1/2 z-20 hidden h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white text-primary shadow-lg transition-transform hover:scale-105 sm:grid"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </>
        )}
      </div>

      {count > 1 && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
          {slides.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setIndex(idx)}
              aria-label={`Ke slide ${idx + 1}`}
              aria-current={index === idx}
              className={`h-2 rounded-full transition-all duration-300 ${
                index === idx ? "w-8 bg-primary" : "w-2.5 bg-muted-foreground/30 hover:bg-muted-foreground/60"
              }`}
            />
          ))}
        </div>
      )}
    </section>
  );
}
