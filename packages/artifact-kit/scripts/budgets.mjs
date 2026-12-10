// What a page may load, gzipped, as the plan for artifacts sets it: the theme
// bootstrap blocks the first paint, the stylesheet paints it, the content
// stylesheet a page opts into paints its plain HTML, and the kit's script
// carries the sheet. The build refuses a kit over any of them, and the
// suite holds the built files to the same numbers, from this one place.
// kit.css carries every named theme. The eleventh, Amethyst, measured on the
// tokens package's themes/all.css, added about 2.9 KB gzipped (22,078 B to
// 24,959 B); 42 KB makes room for it, and it took kit.css to 40,991 B.
export const BUDGETS = Object.freeze({ themeGzip: 2 * 1024, cssGzip: 42 * 1024, contentGzip: 6 * 1024, kitGzip: 160 * 1024 });
