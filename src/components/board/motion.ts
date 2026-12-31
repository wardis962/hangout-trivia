// Movements only the team board has. Printed once by the page. The wild ones are for people who have not asked for less motion.
export const BOARD_CSS = `
html { font-size: clamp(12px, min(1.2vw, 2.1vh), 30px); }
@media (orientation: portrait) { html { font-size: clamp(12px, 2.4vw, 24px); } }
@keyframes bd-cheer { 0%, 100% { transform: none; } 30% { transform: translateY(-18%) rotate(-6deg); } 60% { transform: translateY(-10%) rotate(6deg); } }
@keyframes bd-drop { 0%, 24% { transform: none; } 6%, 18% { transform: translateX(-0.4rem) rotate(-1deg); } 12% { transform: translateX(0.4rem) rotate(1deg); } 40% { transform: translateY(6%) rotate(3deg); } 100% { transform: translateY(130vh) rotate(26deg) scale(0.5); } }
@keyframes bd-judge { 0%, 100% { transform: translateX(0); filter: brightness(1); } 25% { transform: translateX(-0.25rem); } 50% { filter: brightness(1.35); } 75% { transform: translateX(0.25rem); } }
@keyframes bd-throw { 0% { translate: var(--from) 0; } 45% { translate: calc(var(--from) * 0.45) -5rem; } 85% { translate: 0 0.3rem; } 100% { translate: 0 0; } }
@keyframes bd-shake { 0%, 100% { transform: rotate(calc(var(--amp) * -1deg)); } 50% { transform: rotate(calc(var(--amp) * 1deg)); } }
@keyframes bd-spark { 0%, 100% { transform: scale(0.75); } 50% { transform: scale(1.25) rotate(40deg); } }
@keyframes bd-flames { 0%, 100% { transform: scaleY(0.92); } 50% { transform: scaleY(1.1) skewX(4deg); } }
@keyframes bd-gain { 0% { transform: translateY(1.5rem) scale(0.4); opacity: 0; } 20% { transform: none; opacity: 1; } 75% { transform: none; opacity: 1; } 100% { transform: translateY(-1.5rem); opacity: 0; } }
@keyframes bd-turn { 50% { box-shadow: 0 0 0 0.5rem rgb(255 255 255 / 0.12), 0 0 2.2rem var(--team); } }
@keyframes bd-peek { from { transform: translateY(100%); } to { transform: translateY(18%); } }
@keyframes bd-walk { from { left: 50%; } }
.bd-gain { opacity: 0; animation: bd-gain 2.4s ease-out both; }
.bd-peek { display: none; }
.bd-tile:not(:disabled):is(:hover, :focus-visible) .bd-peek { display: block; transform: translateY(18%); }
.bd-potato .hp-flames { transform-box: fill-box; transform-origin: 50% 100%; }
.bd-gone { visibility: hidden; }
@media (prefers-reduced-motion: no-preference) {
  .bd-cheer { animation: bd-cheer 700ms ease-in-out 4; }
  .bd-gone { visibility: visible; animation: bd-drop 1.5s cubic-bezier(0.5, 0, 0.9, 0.5) forwards; }
  .bd-judge { animation: bd-judge 160ms linear infinite; }
  .bd-throw { animation: bd-throw 420ms ease-in-out both; }
  .bd-shake { animation: bd-shake var(--beat) linear infinite; }
  .bd-potato .hp-spark { animation: bd-spark 220ms ease-in-out infinite; }
  .bd-potato .hp-flames { animation: bd-flames 180ms ease-in-out infinite; }
  .bd-turn { animation: bd-turn 1.8s ease-in-out infinite; }
  .bd-tile:not(:disabled):is(:hover, :focus-visible) .bd-peek { animation: bd-peek 240ms cubic-bezier(0.2, 1.5, 0.4, 1) both; }
  .bd-walk { animation: bd-walk 900ms cubic-bezier(0.3, 1.2, 0.5, 1) both; }
}`;
