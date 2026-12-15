"use client";

import { useEffect } from "react";

/** Small, isolated editorial reveals. No scroll handlers or carousel mutations. */
export default function AboutScrollMotion({ enabled }: { enabled: boolean }) {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>(".about-preview .about-main");
    if (!root || !enabled || typeof IntersectionObserver === "undefined") return;
    const preference = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (preference.matches) return;
    const targets = Array.from(root.querySelectorAll<HTMLElement>(
      ".about-founder, .about-service, .about-values > div, .about-metrics > div"
    ));
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const target = entry.target as HTMLElement;
        target.dataset.aboutReveal = "entered";
        observer.unobserve(target);
      }
    }, { threshold: 0, rootMargin: "0px 0px -24px 0px" });
    for (const target of targets) {
      // Do not hide anything already visible at hydration or above a restored
      // scroll position. Offscreen cards alone await their first entrance.
      if (target.getBoundingClientRect().top < window.innerHeight) continue;
      observer.observe(target);
      target.dataset.aboutReveal = "pending";
    }
    const revealFocused = (event: FocusEvent) => {
      if (!(event.target instanceof Element)) return;
      const card = event.target.closest<HTMLElement>('[data-about-reveal="pending"]');
      if (!card || !root.contains(card)) return;
      observer.unobserve(card);
      card.removeAttribute("data-about-reveal");
    };
    const reset = () => {
      observer.disconnect();
      targets.forEach(target => target.removeAttribute("data-about-reveal"));
    };
    const onPreference = () => { if (preference.matches) reset(); };
    root.addEventListener("focusin", revealFocused);
    preference.addEventListener("change", onPreference);
    return () => {
      reset();
      root.removeEventListener("focusin", revealFocused);
      preference.removeEventListener("change", onPreference);
    };
  }, [enabled]);
  return null;
}
