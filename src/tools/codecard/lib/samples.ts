import { blank, step, type Doc } from '../types';

export const SAMPLE: Doc = { ...blank(`const cache = new Map<string, User>();

export async function getUser(id: string) {
  if (cache.has(id)) return cache.get(id);

  const res = await fetch(\`/api/users/\${id}\`);
  const user: User = await res.json();

  cache.set(id, user);
  return user;
}`), name: 'users.ts' };
/** The same function in three moments, to see how the film goes from one to the next. */
export const STORY: Doc = { ...blank(), name: 'total.js', hold: 1.4, steps: [
  step(`function total(cart) {
  let sum = 0;
  for (let i = 0; i < cart.length; i++) {
    sum += cart[i].price;
  }
  return sum;
}`),
  step(`function total(cart) {
  return cart.reduce((sum, item) => {
    return sum + item.price;
  }, 0);
}`),
  { ...step(`const total = cart =>
  cart.reduce((sum, item) => sum + item.price, 0);`), marks: { 1: 'focus' } },
] };
