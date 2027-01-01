/**
 * One speed for everything that opens, closes or moves, so that it all feels like one thing: what comes from elsewhere or changes its size takes
 * `MOVE` on `CURVE`, what only appears takes `FADE`. Marking something as selected stays at .12s. Never slower, except what is meant to be looked
 * at: the welcome screen, the clock, an achievement and what goes on in the background.
 */
export const MOVE = '.28s', FADE = '.2s', CURVE = 'cubic-bezier(.3, .7, .2, 1)';
