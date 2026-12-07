// Registry of algorithm animations: guide id → builder returning a scene (see engine.js).

import {figureHTML, bindAnimations} from './engine.js';
import {primality} from './primality.js';
import {ecm} from './ecm.js';
import {classical} from './classical.js';
import {sieve} from './sieve.js';
import {theory} from './theory.js';
import {quantum} from './quantum.js';
import {rsa} from './rsa.js';

const builders = {...primality, ...ecm, ...classical, ...sieve, ...theory, ...rsa, ...quantum};

export const animationIds = () => Object.keys(builders);

/** All scenes of a guide in the current language (a builder returns one scene or a list). */
export const buildAnimations = id => (builders[id] ? [].concat(builders[id]()) : []);

/** The first scene of a guide, or null when the page has no animation. */
export const buildAnimation = id => buildAnimations(id)[0] ?? null;

/** Figure markup for the guide page; an empty string when there is no animation. */
export const animationHTML = id => buildAnimations(id).map((scene, i) => figureHTML(i ? `${id}-${i + 1}` : id, scene)).join('');

export {bindAnimations};
