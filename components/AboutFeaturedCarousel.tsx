"use client";

import { useEffect, useRef } from "react";
import { mountCaseGallery } from "@/lib/concept-12/case-gallery";

export default function AboutFeaturedCarousel({ markup, motionEnabled }: { markup: string; motionEnabled: boolean }) {
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const rail = host.current?.querySelector<HTMLElement>("#case-rail");
    if (!rail) return;
    const cards = Array.from(rail.querySelectorAll<HTMLElement>("[data-case-slide]"));
    cards.forEach(card => card.classList.remove("is-active"));
    if (!cards.length) return;
    return mountCaseGallery(rail, {
      thumbs: cards,
      reduced: !motionEnabled || window.matchMedia("(prefers-reduced-motion: reduce)").matches,
      autoplay: true,
      speed: 24,
      linkCards: true,
    });
  }, [markup, motionEnabled]);
  return <div ref={host} id="portfolio-section" dangerouslySetInnerHTML={{ __html: markup }} />;
}
