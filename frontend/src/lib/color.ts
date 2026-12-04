const toLum = (hex: string) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return 0.2;
    const [r, g, b] = [0, 2, 4].map((i) => {
        const v = parseInt(m[1].slice(i, i + 2), 16) / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const darken = (hex: string, f: number) => {
    const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
    if (!m) return hex;
    return '#' + [0, 2, 4].map((i) => Math.round(parseInt(m[1].slice(i, i + 2), 16) * f).toString(16).padStart(2, '0')).join('');
};

/** Background + text colours for a stage chip that always reach WCAG AA (4.5:1), darkening the stage colour if needed. */
export function chipColors(hex: string): { backgroundColor: string; color: string } {
    let bg = hex;
    for (let i = 0; i < 6; i++) {
        const lum = toLum(bg);
        const white = 1.05 / (lum + 0.05);
        const dark = (lum + 0.05) / 0.059;
        if (white >= 4.5) return { backgroundColor: bg, color: '#ffffff' };
        if (dark >= 4.5) return { backgroundColor: bg, color: '#0f172a' };
        bg = darken(bg, 0.88);
    }
    return { backgroundColor: bg, color: '#ffffff' };
}
