/** Grams in one US cup (236.6 ml), spooned and levelled. */
export const FOODS = { water: 237, flour: 120, wholeFlour: 113, cornstarch: 112, sugar: 200, brownSugar: 213, icingSugar: 113, butter: 227, oil: 200, milk: 242, cream: 232, yogurt: 240, honey: 336, rice: 198, oats: 90, cocoa: 84, chocolate: 170, almonds: 142, walnuts: 113, groundAlmond: 96, breadcrumbs: 112, coconut: 85, cheese: 113, raisins: 149, salt: 288, bakingPowder: 192, yeast: 149 } as const;
export type Food = keyof typeof FOODS;
export const SPOONS = { cup: 236.588, metricCup: 250, halfCup: 118.294, thirdCup: 78.863, quarterCup: 59.147, tbsp: 14.787, tsp: 4.929, ml: 1, floz: 29.574 } as const;
export type Spoon = keyof typeof SPOONS;
export const grams = (food: Food, ml: number) => (FOODS[food] / SPOONS.cup) * ml;
/** Celsius, Celsius with fan, Fahrenheit, British gas mark. */
export const OVEN = [[140, 120, 275, 1], [150, 130, 300, 2], [170, 150, 325, 3], [180, 160, 350, 4], [190, 170, 375, 5], [200, 180, 400, 6], [220, 200, 425, 7], [230, 210, 450, 8], [240, 220, 475, 9]] as const;
