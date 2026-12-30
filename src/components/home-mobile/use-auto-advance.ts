"use client";

import { useEffect, type RefObject } from "react";

const SLIDE_MS = 400;
const ease = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);

/**
 * Avance automático de una pista con scroll-snap: una pantalla cada `interval` ms, deslizando en 400 ms.
 * Se pausa al tocarla, arrastrarla, enfocarla o con el puntero encima, y reanuda `interval` ms después de soltarla.
 * No corre fuera de pantalla, con la pestaña oculta ni con movimiento reducido. De la última vuelve a la primera.
 */
/** `area`: zona que pausa con puntero, toque o foco (p. ej. pista + flechas). Por defecto, la pista. */
export function useAutoAdvance(ref: RefObject<HTMLElement | null>, count: number, interval = 5000, area?: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const track = ref.current;
    if (!track || count < 2) return;
    const zone = area?.current ?? track;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setTimeout> | undefined;
    let frame = 0;
    let visible = false;
    let holding = false;

    const stop = () => { clearTimeout(timer); timer = undefined; };
    const cancelSlide = () => {
      if (!frame) return;
      cancelAnimationFrame(frame); frame = 0; track.style.scrollSnapType = "";
    };
    const schedule = () => {
      stop();
      if (visible && !holding && document.visibilityState === "visible" && !reduce.matches) timer = setTimeout(advance, interval);
    };
    const advance = () => {
      const width = track.clientWidth;
      if (!width) return;
      const next = (Math.round(track.scrollLeft / width) + 1) % count;
      const from = track.scrollLeft, to = next * width, start = performance.now();
      // Sin snap mientras dura la animación; si no, el navegador la corta.
      track.style.scrollSnapType = "none";
      const step = (now: number) => {
        const progress = Math.min(1, (now - start) / SLIDE_MS);
        track.scrollLeft = from + (to - from) * ease(progress);
        if (progress < 1) { frame = requestAnimationFrame(step); return; }
        frame = 0; track.style.scrollSnapType = ""; schedule();
      };
      frame = requestAnimationFrame(step);
    };
    const hold = () => { holding = true; cancelSlide(); stop(); };
    const release = () => { if (zone.matches(":hover")) return; holding = false; schedule(); };
    const onVisibility = () => (document.visibilityState === "visible" ? schedule() : stop());

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      if (visible) schedule(); else { cancelSlide(); stop(); }
    }, { threshold: 0.5 });
    observer.observe(track);
    const events: Array<[string, () => void]> = [
      ["pointerdown", hold], ["touchstart", hold], ["focusin", hold], ["mouseenter", hold],
      ["pointerup", release], ["touchend", release], ["focusout", release], ["mouseleave", release],
    ];
    for (const [name, handler] of events) zone.addEventListener(name, handler, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    reduce.addEventListener("change", schedule);
    return () => {
      observer.disconnect(); stop(); cancelSlide();
      for (const [name, handler] of events) zone.removeEventListener(name, handler);
      document.removeEventListener("visibilitychange", onVisibility);
      reduce.removeEventListener("change", schedule);
    };
  }, [ref, count, interval, area]);
}
