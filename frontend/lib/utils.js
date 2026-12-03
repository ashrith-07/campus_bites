// Joins class names, skipping falsy values: cn('a', cond && 'b').
export const cn = (...classes) => classes.flat().filter(Boolean).join(' ');
