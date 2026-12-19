/**
 * The hero's one-time entrance (orbit.module.css), as two inline scripts so it never waits for
 * hydration and the masked headline never reveals a fallback font.
 */

/** In <head>, before first paint: arm the intro on the landing page unless motion is reduced. */
export const introHeadScript = `(function(){try{var d=document.documentElement;if(location.pathname!=='/'||matchMedia('(prefers-reduced-motion: reduce)').matches)return;d.classList.add('intro');setTimeout(function(){d.classList.remove('intro','intro-play')},5000)}catch(e){}})()`

/**
 * Right after the hero: once fonts are ready (or 700ms), start on the second frame. When the last
 * CTA's animation ends (or after 3s) drop both classes, so no animation or will-change remains.
 */
export const introStartScript = `(function(){var d=document.documentElement;if(!d.classList.contains('intro'))return;var started=false;function done(){d.classList.remove('intro','intro-play')}function start(){if(started)return;started=true;d.classList.add('intro-play');var last=document.querySelector('[data-intro-last]');var t=setTimeout(done,3000);if(last)last.addEventListener('animationend',function h(e){if(e.target!==last)return;last.removeEventListener('animationend',h);clearTimeout(t);done()})}function go(){requestAnimationFrame(function(){requestAnimationFrame(start)})}setTimeout(go,700);if(document.fonts&&document.fonts.ready)document.fonts.ready.then(go)})()`
