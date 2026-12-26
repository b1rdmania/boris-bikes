// Grand Theft Velo is always on a Citrus. ?joust starts beside the joust.
const q = globalThis.location?.search || '';
export const JOUST = /[?&]joust\b/.test(q);
export const CITRUS = true;
