/** Courbe de easing signature de Papillon (papillon.bzh). */
export const easeOutPapillon: [number, number, number, number] = [0.3, 0, 0, 1];

export const springSoft = {
  type: "spring" as const,
  stiffness: 260,
  damping: 28,
  mass: 0.9,
};

export const fadeUp = {
  initial: { opacity: 0, y: 18 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: "-80px" },
  transition: { duration: 0.6, ease: easeOutPapillon },
};
