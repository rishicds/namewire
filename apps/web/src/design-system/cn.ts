/** Join class names, skipping falsy values. Tailwind classes here never conflict by design. */
export const cn = (...classes: (string | false | null | undefined)[]) => classes.filter(Boolean).join(' ')
