const GLYPHS = {
    tank: {
        color: "#4a90d9",
        mark: '<path d="M12 3.6 5.6 6.2v5.4c0 3.9 2.6 7.2 6.4 8.5 3.8-1.3 6.4-4.6 6.4-8.5V6.2z"/>',
    },
    heal: { color: "#3fbf5f", mark: '<path d="M10 4.5h4v5.5h5.5v4H14v5.5h-4V14H4.5v-4H10z"/>' },
    dps: {
        color: "#d94a4a",
        mark: '<path d="M12 3.2l2.4 4.6v6.4H9.6V7.8zM6.6 14.2h10.8v2.2H6.6zM10.9 16.4h2.2v3.1h-2.2z"/><circle cx="12" cy="20.4" r="1.5"/>',
    },
} as const;

/** The role glyph of `wow-icon` as a picture, for the link cards: they are drawn outside this remote. */
export function roleGlyphUrl(role: keyof typeof GLYPHS): string {
    const { color, mark } = GLYPHS[role];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="${color}"><rect x="0.5" y="0.5" width="23" height="23" rx="4" fill="#14161c"/>${mark}</svg>`;
    return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
