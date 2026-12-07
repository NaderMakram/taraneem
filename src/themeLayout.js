// Shared by the theme editor, theme store, and presentation preload.
(function (root) {
  const DEFAULT_LAYOUT = Object.freeze({
    padding: Object.freeze({ top: 5, right: 6, bottom: 5, left: 6 }),
    // The old 3.8vw heading + 2.7vw gap occupies ~13% of usable 16:9 height.
    bibleReferenceHeight: 13,
  });

  function normalizeThemeLayout(value, fallback = DEFAULT_LAYOUT) {
    const copy = (layout) => layout ? {
      padding: { ...layout.padding },
      bibleReferenceHeight: layout.bibleReferenceHeight,
    } : null;
    // Themes created before layout settings were introduced keep familiar spacing.
    if (value === undefined) return copy(DEFAULT_LAYOUT);
    const isPercentage = (number, minimum, maximum) =>
      typeof number === "number" && Number.isFinite(number) &&
      number >= minimum && number <= maximum;
    if (!value || !["top", "right", "bottom", "left"].every(
      (side) => isPercentage(value.padding?.[side], 0, 95)
    ) || value.padding.top + value.padding.bottom > 95 ||
      value.padding.left + value.padding.right > 95 ||
      !isPercentage(value.bibleReferenceHeight, 5, 95)) {
      return copy(fallback);
    }
    return copy(value);
  }

  function getThemeLayoutVariables(value) {
    const layout = normalizeThemeLayout(value);
    return {
      ...Object.fromEntries(Object.entries(layout.padding).map(
        ([side, percentage]) => [`--slide-padding-${side}`, `${percentage}%`]
      )),
      "--bible-reference-height": `${layout.bibleReferenceHeight}%`,
    };
  }

  const api = { DEFAULT_LAYOUT, normalizeThemeLayout, getThemeLayoutVariables };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TaraneemThemeLayout = api;
})(globalThis);
