const defaultDarkStyle = "dataviz-dark";

export function resolveMapTilerStyleUrl() {
  const key = process.env.NEXT_PUBLIC_MAPTILER_KEY;
  const legacyStyleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();

  if (!key) {
    return legacyStyleUrl || null;
  }

  const style = process.env.NEXT_PUBLIC_MAPTILER_DARK_STYLE?.trim() || defaultDarkStyle;

  return `https://api.maptiler.com/maps/${style}/style.json?key=${encodeURIComponent(key)}`;
}
