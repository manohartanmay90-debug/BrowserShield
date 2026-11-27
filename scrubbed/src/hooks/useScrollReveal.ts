// src/hooks/useScrollReveal.ts
// Adds the "visible" class to elements when they enter the viewport.
// Usage:  useScrollReveal('.anim-section')

import { useEffect } from 'react';

export function useScrollReveal(selector: string = '.anim-section') {
  useEffect(() => {
    const elements = document.querySelectorAll<HTMLElement>(selector);
    if (!elements.length) return;

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible');
            // Once revealed, stop observing – no re-animation on scroll up
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    elements.forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [selector]);
}
