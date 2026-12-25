import { useQuery } from "@tanstack/react-query";
import useEmblaCarousel from "embla-carousel-react";
import { bannersApi, type CmsMobileBannerDto } from "@/lib/api";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const AUTOPLAY_MS = 4500;
const MAX_BANNERS = 5;

export function BannerCarousel() {
  const navigate = useNavigate();
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const [selected, setSelected] = useState(0);
  const pausedRef = useRef(false);
  const draggedRef = useRef(false);

  const { data, isLoading } = useQuery({
    queryKey: ["banners", "active"],
    queryFn: bannersApi.listActive,
    staleTime: 60_000,
  });
  const banners = (data ?? []).filter((b) => !!b.imageUrl).slice(0, MAX_BANNERS);

  const onSelect = useCallback(() => {
    if (emblaApi) setSelected(emblaApi.selectedScrollSnap());
  }, [emblaApi]);

  useEffect(() => {
    if (!emblaApi) return;
    onSelect();
    emblaApi.on("select", onSelect);
    emblaApi.on("reInit", onSelect);
    emblaApi.on("pointerDown", () => {
      pausedRef.current = true;
      draggedRef.current = false;
    });
    emblaApi.on("scroll", () => {
      draggedRef.current = true;
    });
    emblaApi.on("pointerUp", () => {
      pausedRef.current = false;
    });
    return () => {
      emblaApi.off("select", onSelect);
      emblaApi.off("reInit", onSelect);
    };
  }, [emblaApi, onSelect]);

  useEffect(() => {
    if (!emblaApi || banners.length < 2) return;
    const id = window.setInterval(() => {
      if (!pausedRef.current && !document.hidden) emblaApi.scrollNext();
    }, AUTOPLAY_MS);
    return () => window.clearInterval(id);
  }, [emblaApi, banners.length]);

  const handleBannerClick = (banner: CmsMobileBannerDto) => {
    if (draggedRef.current) return;
    const target = banner.redirectTarget?.trim();
    if (!target) return;
    if (banner.redirectType === "INTERNAL") {
      navigate(target);
    } else {
      window.open(target, "_blank", "noopener,noreferrer");
    }
  };

  if (isLoading) {
    return <div className="w-full aspect-[16/7] sm:aspect-[16/6] rounded-lg bg-slate-200 animate-pulse mb-6" />;
  }
  if (banners.length === 0) return null;

  return (
    <div
      className="relative w-full overflow-hidden rounded-lg mb-6 group"
      onMouseEnter={() => (pausedRef.current = true)}
      onMouseLeave={() => (pausedRef.current = false)}
      onTouchStart={() => (pausedRef.current = true)}
      onTouchEnd={() => (pausedRef.current = false)}
      role="region"
      aria-roledescription="carousel"
      aria-label="Banners"
    >
      <div className="overflow-hidden" ref={emblaRef}>
        <div className="flex">
          {banners.map((banner) => {
            const clickable = !!banner.redirectTarget?.trim();
            return (
              <div key={banner.id} className="relative min-w-0 shrink-0 grow-0 basis-full">
                <div className="relative w-full aspect-[16/7] sm:aspect-[16/6] bg-slate-100">
                  <img
                    src={banner.imageUrl}
                    alt={banner.title || "Banner"}
                    className="absolute inset-0 w-full h-full object-cover select-none"
                    draggable={false}
                    loading="lazy"
                  />
                  {clickable && (
                    <button
                      type="button"
                      onClick={() => handleBannerClick(banner)}
                      className="absolute inset-0 cursor-pointer"
                      aria-label={banner.title ? `Open ${banner.title}` : "Open banner link"}
                    />
                  )}
                  {banner.title && (
                    <div className="pointer-events-none absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/60 to-transparent p-4 pb-7">
                      <h3 className="text-white font-semibold text-sm sm:text-base">{banner.title}</h3>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {banners.length > 1 && (
        <>
          <button
            type="button"
            onClick={() => emblaApi?.scrollPrev()}
            className="hidden sm:flex absolute left-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-slate-900 p-2 rounded-full transition-opacity opacity-0 group-hover:opacity-100"
            aria-label="Previous banner"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => emblaApi?.scrollNext()}
            className="hidden sm:flex absolute right-2 top-1/2 -translate-y-1/2 bg-white/80 hover:bg-white text-slate-900 p-2 rounded-full transition-opacity opacity-0 group-hover:opacity-100"
            aria-label="Next banner"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
          <div className="absolute bottom-2 left-0 right-0 flex justify-center gap-2">
            {banners.map((b, index) => (
              <button
                key={b.id}
                type="button"
                onClick={() => emblaApi?.scrollTo(index)}
                className={cn(
                  "h-2 rounded-full transition-all",
                  index === selected ? "w-5 bg-white" : "w-2 bg-white/60"
                )}
                aria-label={`Go to banner ${index + 1}`}
              />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
