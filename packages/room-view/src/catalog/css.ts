/**
 * The style of a room component. It follows the property `color-scheme` of the page: each color is a `light-dark()` pair.
 * The attribute `data-theme` of the root fixes one scheme when the host gives a theme. The class `rv` scopes each rule.
 * The view has one column from 320 px, and each button is 44 px high, so a thumb hits it.
 */
export const SCENE_CSS = `
.rv{--rv-line:light-dark(#22364a,#cfe6ff);--rv-floor:light-dark(#dfe5ea,#17395a);--rv-wall:light-dark(#fcfcfb,#1f4a73);--rv-glass:light-dark(#8fc4e8,#9fd0ff);--rv-object:light-dark(#b8c0c8,#2a5580);--rv-accent:light-dark(#b07d00,#ffd24a);--rv-unknown:light-dark(#55677a,#a9bfd4);--rv-ok:light-dark(#1f5fa8,#6fb3f2);--rv-near:light-dark(#d9662f,#f5a962);--rv-over:light-dark(#c62f2f,#f0625f);--rv-halo:light-dark(#ffffff,#0e2740);color-scheme:light dark;display:block;box-sizing:border-box;width:100%;max-width:100%;color:CanvasText;font:inherit}
.rv[data-theme=light]{color-scheme:light}
.rv[data-theme=dark]{color-scheme:dark}
.rv *{box-sizing:border-box}
.rv-bar{display:flex;flex-wrap:wrap;gap:.5rem;margin:0 0 .5rem}
.rv-bar button,.rv-pick{min-height:44px;min-width:44px;padding:.25rem .75rem;font:inherit;color:inherit;background:Canvas;border:1px solid var(--rv-line);border-radius:.375rem;cursor:pointer}
.rv-bar button[aria-pressed=true],.rv-pick[aria-pressed=true]{background:var(--rv-accent);color:Canvas}
.rv button:focus-visible{outline:3px solid var(--rv-accent);outline-offset:2px}
.rv-stage{position:relative;width:100%;height:min(60vh,28rem);min-height:14rem;border:1px solid var(--rv-line);border-radius:.375rem;overflow:hidden}
.rv-stage>*{position:absolute;inset:0;width:100%;height:100%}
.rv-stage [hidden]{display:none}
.rv-plan{display:block}
.rv-plan .rv-solid{stroke:var(--rv-line);stroke-width:1.5;vector-effect:non-scaling-stroke;cursor:pointer}
.rv-plan .rv-floor{fill:var(--rv-floor)}
.rv-plan .rv-wall{fill:var(--rv-wall)}
.rv-plan .rv-glass{fill:var(--rv-glass)}
.rv-plan .rv-object{fill:var(--rv-object)}
.rv-plan .is-selected{stroke:var(--rv-accent);stroke-width:3}
.rv-plan .rv-mark{stroke:var(--rv-halo);stroke-width:1.5;vector-effect:non-scaling-stroke;cursor:pointer}
.rv-plan .rv-link{fill:none;stroke-width:2;vector-effect:non-scaling-stroke;stroke-dasharray:4 3}
.rv-plan .rv-level-unknown{fill:var(--rv-unknown);stroke:var(--rv-unknown)}
.rv-plan .rv-level-ok{fill:var(--rv-ok);stroke:var(--rv-ok)}
.rv-plan .rv-level-near{fill:var(--rv-near);stroke:var(--rv-near)}
.rv-plan .rv-level-over{fill:var(--rv-over);stroke:var(--rv-over)}
.rv-plan .rv-mark.rv-level-unknown,.rv-plan .rv-mark.rv-level-ok,.rv-plan .rv-mark.rv-level-near,.rv-plan .rv-mark.rv-level-over{stroke:var(--rv-halo)}
.rv-status{margin:.5rem 0;min-height:1.5em}
.rv-status[data-kind=error]{color:var(--rv-over);font-weight:600}
.rv-data summary{min-height:44px;display:flex;align-items:center;cursor:pointer}
.rv-scroll{max-width:100%;overflow-x:auto}
.rv table{border-collapse:collapse;width:100%}
.rv caption{text-align:left;font-weight:600;padding:.25rem 0}
.rv th,.rv td{padding:.25rem .5rem;border-bottom:1px solid var(--rv-line);text-align:left;vertical-align:middle}
@media (prefers-reduced-motion:reduce){.rv *{transition:none!important;animation:none!important}}
`;
