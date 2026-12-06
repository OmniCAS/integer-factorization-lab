// Registry of algorithm animations: guide id → builder returning a scene (see engine.js).

import {figureHTML, bindAnimations} from './engine.js';
import {primality} from './primality.js';

const builders = {...primality};

export const animationIds = () => Object.keys(builders);

/** The scene for a guide in the current language, or null when the page has no animation. */
export const buildAnimation = id => (builders[id] ? builders[id]() : null);

/** Figure markup for the guide page; an empty string when there is no animation. */
export function animationHTML(id) {
  const scene = buildAnimation(id);
  return scene ? figureHTML(id, scene) : '';
}

export {bindAnimations};
