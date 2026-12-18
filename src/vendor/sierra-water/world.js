// Sierra Water (MIT) · Rehan and Sierra Water contributors. See LICENSE.
export const clamp = (x, lo, hi) => Math.max(lo, Math.min(x,hi));
export function smooth(a,b,x) {
  const t = clamp((x-a)/(b-a),0,1);
  return t*t*(3-2*t);
}
export function rand(seed) {
  let s = seed | 0;
  return () => {
    s = (s + 0x6D2B79F5) | 0;
    let v = Math.imul(s ^ (s>>>15), 1|s);
    v ^= v + Math.imul(v ^ (v>>>7), 61|v);
    return ((v ^ (v>>>14))>>>0) / 4294967296;
  };
}
