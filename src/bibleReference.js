// Used by the editor, theme store, and presentation preload.
(function (root) {
  function normalizeBibleReference(value, fontIds, strict = false) {
    const defaults = { font: null, verseNumberPosition: "verse" };
    if (value === undefined) return defaults;
    if (!value || typeof value !== "object" ||
      (value.font != null && !fontIds.has(value.font)) ||
      (value.verseNumberPosition !== undefined &&
        !["verse", "reference"].includes(value.verseNumberPosition))) {
      return strict ? null : defaults;
    }
    return { font: value.font ?? null, verseNumberPosition: value.verseNumberPosition ?? "verse" };
  }

  function formatBibleVerseNumber(value) {
    const digits = String(value ?? "").trim()
      .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
      .replace(/[۰-۹]/g, (digit) => String(digit.charCodeAt(0) - 0x06f0));
    if (!/^\d{1,3}$/.test(digits) || Number(digits) === 0) return "";
    return Number(digits).toLocaleString("ar-EG", { useGrouping: false });
  }

  function updateBibleReference(reference, verseNumber, includeVerseNumber) {
    const document = reference.ownerDocument;
    let group = reference.querySelector(".bible-reference-group");
    if (!group) {
      group = document.createElement("span");
      group.className = "bible-reference-group";
      group.dir = "rtl";
      const label = document.createElement("span");
      label.className = "bible-reference-label";
      for (const node of Array.from(reference.childNodes)) {
        if (node.nodeType === 3 && !node.textContent.trim()) {
          node.remove();
          continue;
        }
        if (!node.classList?.contains("chapter-title-en")) label.appendChild(node);
      }
      const separator = document.createElement("span");
      separator.className = "bible-reference-separator";
      separator.textContent = ":";
      const slot = document.createElement("span");
      slot.className = "bible-reference-verse-slot";
      const number = document.createElement("bdi");
      number.className = "bible-reference-verse-number";
      number.dir = "rtl";
      slot.appendChild(number);
      // Reserve the widest three-digit value for the selected font. The visible
      // number starts next to the colon; unused room stays on its outside edge.
      for (const digit of "٠١٢٣٤٥٦٧٨٩") {
        const reserve = document.createElement("span");
        reserve.className = "bible-reference-verse-reserve";
        reserve.setAttribute("aria-hidden", "true");
        reserve.textContent = digit.repeat(3);
        slot.appendChild(reserve);
      }
      group.append(label, separator, slot);
      reference.prepend(group);
    }
    const formatted = formatBibleVerseNumber(verseNumber);
    const showNumber = includeVerseNumber && Boolean(formatted);
    group.querySelector(".bible-reference-separator").hidden = !showNumber;
    group.querySelector(".bible-reference-verse-slot").hidden = !showNumber;
    group.querySelector(".bible-reference-verse-number").textContent = formatted;
  }

  const api = { normalizeBibleReference, formatBibleVerseNumber, updateBibleReference };
  if (typeof module === "object" && module.exports) module.exports = api;
  root.TaraneemBibleReference = api;
})(globalThis);
