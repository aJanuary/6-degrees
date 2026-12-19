export const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? '' : 's'}`;

export const coins = (count: number) => plural(count, 'coin');
