// Run with: npm run test:themes
const { app, BrowserWindow } = require("electron");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");

app.on("window-all-closed", () => {});
const theme = {
  kind: "custom", id: "custom-layout-smoke", name: "Layout smoke",
  background: { type: "color", color: "#15171D" },
  textColor: "#FFFFFF", accentColor: "#CA2328", shadow: "none",
  fonts: { bible: "MyTimesNewRoman", song: "MyCalibri" },
  alignment: { song: { vertical: "center" }, bible: { horizontal: "right", vertical: "top" } },
  layout: { padding: { top: 10, right: 12, bottom: 20, left: 8 }, bibleReferenceHeight: 25 },
};
const frame = `new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))`;
const near = (actual, expected, label) => assert.ok(Math.abs(actual - expected) < 2, `${label}: ${actual} ≠ ${expected}`);

app.whenReady().then(async () => {
  try {
    const output = fs.mkdtempSync(path.join(os.tmpdir(), "taraneem-theme-layout-"));
    const editor = new BrowserWindow({ show: false, width: 1400, height: 1000 });
    const slide = new BrowserWindow({ show: false, width: 1000, height: 700,
      webPreferences: { nodeIntegration: true, preload: path.join(__dirname, "../src/songPreload.js") } });
    await Promise.all([
      editor.loadFile(path.join(__dirname, "../src/index.html")),
      slide.loadFile(path.join(__dirname, "../src/song.html")),
    ]);
    await editor.webContents.executeJavaScript(`(async () => {
      window.myCustomAPI = { getThemes: async () => [${JSON.stringify(theme)}],
        saveTheme: async value => { window.savedTheme = value; return { ...value, id: 'custom-saved' }; } };
      const { initializeThemeManager } = await import('./helpers/theme-manager.js');
      const manager = initializeThemeManager();
      await manager.refresh();
      document.getElementById('startup-loader').remove();
      const modal = document.getElementById('settings-modal');
      modal.classList.add('open');
      modal.dataset.currentPage = 'theme-editor';
      modal.querySelectorAll('[data-page]').forEach(page => { page.hidden = page.dataset.page !== 'theme-editor'; });
      await manager.onPageShown('theme-editor', { themeId: '${theme.id}' });
      await document.fonts.ready;
      await ${frame};
    })()`);
    const editorState = () => editor.webContents.executeJavaScript(`(() => {
      const card = document.querySelector('[data-preview-type=bible]');
      const area = card.querySelector('.theme-preview-content');
      const reference = card.querySelector('.theme-preview-reference');
      const rect = element => { const r = element.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };
      return { open: document.getElementById('theme-advanced-options').open,
        paddingGuide: getComputedStyle(area, '::before').content,
        splitGuide: getComputedStyle(area, '::after').content,
        card: rect(card), area: rect(area), reference: rect(reference), dirty: window.themeManager.hasUnsavedChanges() };
    })()`);
    let state = await editorState();
    assert.equal(state.open, false);
    assert.equal(state.paddingGuide, "none");
    assert.equal(state.splitGuide, "none");
    assert.equal(state.dirty, false);
    near(state.area.height, state.card.height * 0.7, "Preview remaining height");
    near(state.reference.height, state.area.height * 0.25, "Preview reference split");
    await editor.webContents.executeJavaScript(`document.getElementById('theme-advanced-options').open = true; ${frame}`);
    await editor.webContents.executeJavaScript(`document.getElementById('theme-advanced-options').scrollIntoView({ block: 'center' }); ${frame}`);
    state = await editorState();
    assert.notEqual(state.paddingGuide, "none");
    assert.notEqual(state.splitGuide, "none");
    assert.equal(state.dirty, false);
    await editor.webContents.executeJavaScript(`(() => {
      for (const [id, value] of [['theme-padding-top', 15], ['theme-bible-reference-height', 5]]) {
        const input = document.getElementById(id); input.value = value; input.dispatchEvent(new Event('input', { bubbles: true }));
      }
    })(); ${frame}`);
    state = await editorState();
    assert.equal(state.dirty, true);
    near(state.area.height, state.card.height * 0.65, "Updated preview padding");
    near(state.reference.height, state.area.height * 0.05, "Minimum reference split");
    const referencePreview = await editor.webContents.executeJavaScript(`(async () => {
      const font = document.getElementById('theme-bible-reference-font');
      const mainFont = document.getElementById('theme-bible-font');
      const toggle = document.getElementById('theme-bible-reference-verse-number');
      const reference = document.querySelector('[data-preview-type=bible] .theme-preview-reference');
      const body = document.querySelector('[data-preview-type=bible] .theme-preview-text');
      const bodyNumber = document.querySelector('.theme-preview-verse-number');
      const change = input => input.dispatchEvent(new Event('change', { bubbles: true }));
      const defaults = font.value === '' && !toggle.checked;
      mainFont.value = 'din-next'; change(mainFont); await ${frame}; await document.fonts.ready;
      const inherited = getComputedStyle(reference).fontFamily;
      font.value = 'MyCalibri'; change(font);
      toggle.checked = true; change(toggle);
      await ${frame}; await document.fonts.ready; await ${frame};
      const overridden = getComputedStyle(reference).fontFamily;
      const bodyFont = getComputedStyle(body).fontFamily;
      const number = reference.querySelector('.bible-reference-verse-number').textContent;
      const hidden = getComputedStyle(bodyNumber).display === 'none';
      toggle.checked = false; change(toggle); await ${frame};
      const restored = getComputedStyle(bodyNumber).display !== 'none';
      toggle.checked = true; change(toggle); await ${frame};
      return { defaults, inherited, overridden, bodyFont, number, hidden, restored };
    })()`);
    assert.ok(referencePreview.defaults && referencePreview.hidden && referencePreview.restored);
    assert.match(referencePreview.inherited, /din-next/);
    assert.match(referencePreview.overridden, /MyCalibri/);
    assert.match(referencePreview.bodyFont, /din-next/);
    assert.equal(referencePreview.number, "٨");
    await editor.webContents.executeJavaScript(`document.getElementById('theme-advanced-options').open = false; ${frame}`);
    assert.equal((await editorState()).splitGuide, "none");
    await editor.webContents.executeJavaScript(`document.getElementById('theme-advanced-options').open = true; ${frame}`);
    await editor.webContents.executeJavaScript(`document.getElementById('theme-bible-reference-title').scrollIntoView({ block: 'center' }); ${frame}`);
    fs.writeFileSync(path.join(output, "editor.png"), (await editor.webContents.capturePage()).toPNG());
    await editor.webContents.executeJavaScript(`document.getElementById('theme-editor-form').requestSubmit(); ${frame}`);
    const saved = await editor.webContents.executeJavaScript(`window.savedTheme`);
    assert.deepEqual(saved.layout, { padding: { top: 15, right: 12, bottom: 20, left: 8 }, bibleReferenceHeight: 5 });
    assert.deepEqual(saved.bibleReference, { font: "MyCalibri", verseNumberPosition: "reference" });
    const generatedSlides = await editor.webContents.executeJavaScript(`(async () => {
      document.getElementById('preview_output').innerHTML = '<div class="song-title"><h4>تكوين ٤٩</h4><div class="verse-info"><span class="current-verse"></span><span class="separator"></span></div></div><h4 class="chapter-title-en">Genesis 49</h4><div class="bible-verse slide active"></div>';
      const output = [];
      window.myCustomAPI.updateSongWindow = (html, isBible) => output.push({ html, isBible });
      const { newSlide } = await import('./helpers/newSlide.js');
      const active = document.querySelector('.bible-verse.active');
      for (const number of ['1', '10', '111']) {
        active.dataset.verseNumber = number;
        active.innerHTML = '<span class="verseNumber">٨</span><div>آية للاختبار مع نص طويل يكفي لإظهار الشاهد على شاشة العرض.</div>';
        newSlide(active.innerHTML);
      }
      return output;
    })()`);
    slide.webContents.send('set-theme', { ...theme, bibleReference: { font: null, verseNumberPosition: 'reference' } });
    for (const [index, generated] of generatedSlides.entries()) {
      assert.equal(generated.isBible, true);
      slide.webContents.send('update-song-window', generated.html, true);
      await slide.webContents.executeJavaScript(frame);
      assert.equal(await slide.webContents.executeJavaScript(`document.querySelector('.bible-reference-verse-number').textContent`), ['١', '١٠', '١١١'][index]);
    }
    assert.equal(generatedSlides.length, 3);

    const bible = `<div class="container bible-container"><div class="head bible-head"><div class="song-title">أفسس ٢</div></div><div class="body bible-body"><span class="verseNumber">٨</span><div><span class="first-word-wrapper"><span class="verse-number-center">٨</span>لأنَّكُمْ</span> بالنِّعمَةِ مُخَلَّصونَ، بالإيمانِ، وذلكَ ليس مِنكُمْ. هو عَطيَّةُ اللهِ.</div></div></div>`;
    const slideState = () => slide.webContents.executeJavaScript(`(() => {
      const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x, y: r.y, right: r.right, width: r.width, height: r.height }; };
      const body = document.querySelector('.bible-body');
      const text = body.querySelector(':scope > div');
      return { width: innerWidth, height: innerHeight, content: rect('#content'), reference: rect('.bible-head'),
        body: rect('.bible-body'), text: rect('.bible-body > div'), fits: text.scrollHeight <= body.clientHeight + 1,
        verseNumber: rect('.bible-body .verseNumber'), centeredVerseNumber: rect('.bible-body .verse-number-center'),
        childFont: getComputedStyle(text.firstElementChild).fontSize,
        parentFont: getComputedStyle(text).fontSize };
    })()`);
    for (const [width, height, number] of [[1000, 700, "٨"], [600, 900, "٢٠"], [1600, 500, "١٠١"]]) {
      slide.setContentSize(width, height);
      slide.webContents.send("set-theme", theme);
      slide.webContents.send("update-song-window", bible.replaceAll("٨", number), true);
      await slide.webContents.executeJavaScript(`(async () => { await document.fonts.ready; await ${frame}; })()`);
      const rendered = await slideState();
      near(rendered.content.x, width * 0.08, "Slide left padding");
      near(rendered.content.y, height * 0.10, "Slide top padding");
      near(rendered.content.width, width * 0.80, "Slide remaining width");
      near(rendered.content.height, height * 0.70, "Slide remaining height");
      near(rendered.reference.height, rendered.content.height * 0.25, "Slide reference split");
      near(rendered.body.height, rendered.content.height * 0.75, "Slide verse split");
      near(rendered.text.y, rendered.body.y, "Top alignment within verse region");
      assert.ok(rendered.verseNumber.width > 0);
      assert.ok(rendered.verseNumber.right <= Math.min(rendered.body.right, rendered.content.right),
        `Right-aligned verse number ${number} fits inside the slide`);
      assert.equal(rendered.fits, true);
      assert.equal(rendered.childFont, rendered.parentFont);
    }
    slide.webContents.send("set-theme", { ...theme, alignment: { ...theme.alignment, bible: { horizontal: "center", vertical: "center" } },
      layout: { ...theme.layout, bibleReferenceHeight: 60 } });
    await slide.webContents.executeJavaScript(frame);
    const centered = await slideState();
    near(centered.text.y + centered.text.height / 2, centered.body.y + centered.body.height / 2, "Center alignment within verse region");
    near(centered.body.height, centered.content.height * 0.40, "Updated verse region");
    assert.equal(centered.verseNumber.width, 0);
    assert.ok(centered.centeredVerseNumber.width > 0);
    await slide.webContents.executeJavaScript(`new Promise(resolve => setTimeout(resolve, 180))`);
    assert.equal(await slide.webContents.executeJavaScript(`getComputedStyle(document.getElementById('content')).opacity`), "1");
    fs.writeFileSync(path.join(output, "slide.png"), (await slide.webContents.capturePage()).toPNG());

    // One-, two-, and three-digit verses retain exactly the same label, colon,
    // number anchor, and fitted font size, including when the heading must shrink.
    const referenceGeometry = () => slide.webContents.executeJavaScript(`(() => {
      const rect = selector => { const r = document.querySelector(selector).getBoundingClientRect(); return { x: r.x, right: r.right, width: r.width }; };
      return { label: rect('.bible-reference-label'), separator: rect('.bible-reference-separator'),
        slot: rect('.bible-reference-verse-slot'), number: rect('.bible-reference-verse-number'),
        group: rect('.bible-reference-group'), heading: rect('.bible-head'),
        text: document.querySelector('.bible-reference-verse-number').textContent,
        font: getComputedStyle(document.querySelector('.bible-reference-label .song-title')).fontFamily,
        size: getComputedStyle(document.querySelector('.bible-head')).fontSize,
        bodyFont: getComputedStyle(document.querySelector('.bible-body > div')).fontFamily,
        bodyNumberHidden: [...document.querySelectorAll('.bible-body .verseNumber, .bible-body .verse-number-center')]
          .every(number => getComputedStyle(number).display === 'none') };
    })()`);
    for (const width of [600, 1400]) {
      slide.setContentSize(width, 800);
      for (const font of ["MyCalibri", "MyTimesNewRoman", "ibm-plex", "traditional-arabic", "din-next", "adobe-arabic", "swissra-condensed"]) {
        slide.webContents.send('set-theme', { ...theme,
          bibleReference: { font, verseNumberPosition: 'reference' } });
        let initial;
        for (const number of ["١", "١٠", "١١١", "٨٨٨"]) {
          const content = bible.replace('أفسس ٢', 'تكوين ٤٩').replaceAll('٨', number);
          slide.webContents.send('update-song-window', content, true);
          await slide.webContents.executeJavaScript(`(async () => { await ${frame}; await document.fonts.ready; await ${frame}; })()`);
          const geometry = await referenceGeometry();
          assert.equal(geometry.text, number);
          assert.equal(geometry.bodyNumberHidden, true);
          assert.ok(geometry.font.includes(font));
          assert.match(geometry.bodyFont, /MyTimesNewRoman/);
          assert.ok(geometry.number.width <= geometry.slot.width + 1);
          assert.ok(geometry.group.width <= geometry.heading.width + 1);
          near(geometry.label.x - geometry.separator.right, geometry.separator.x - geometry.number.right, "Equal gaps around colon");
          if (initial) {
            near(geometry.label.x, initial.label.x, "Stable reference label");
            near(geometry.separator.x, initial.separator.x, "Stable colon");
            near(geometry.number.right, initial.number.right, "Stable number anchor");
            near(geometry.slot.width, initial.slot.width, "Reserved three-digit width");
            assert.equal(geometry.size, initial.size);
          } else initial = geometry;
        }
      }
    }
    fs.writeFileSync(path.join(output, "reference.png"), (await slide.webContents.capturePage()).toPNG());
    slide.webContents.send('set-theme', { ...theme,
      fonts: { ...theme.fonts, bible: 'din-next' }, bibleReference: { font: null, verseNumberPosition: 'verse' } });
    await slide.webContents.executeJavaScript(frame);
    const restoredReference = await slide.webContents.executeJavaScript(`(() => ({
      font: getComputedStyle(document.querySelector('.bible-head .song-title')).fontFamily,
      hidden: document.querySelector('.bible-reference-verse-slot').hidden,
      visibleBodyNumber: getComputedStyle(document.querySelector('.bible-body .verseNumber')).display !== 'none'
    }))()`);
    assert.match(restoredReference.font, /din-next/);
    assert.ok(restoredReference.hidden && restoredReference.visibleBodyNumber);
    const song = `<div class="container song-container"><div class="body song-body"><span class="verseNumber">١</span><div>في موكب جيش الغالبين<br>سوف أسير مع يسوع<br>فادي حياتي على الصليب<br>قائد الجيش العظيم</div></div></div>`;
    slide.webContents.send("update-song-window", song, false);
    await slide.webContents.executeJavaScript(`new Promise(resolve => setTimeout(resolve, 200))`);
    for (const vertical of ["top", "center"]) {
      slide.webContents.send("set-theme", { ...theme, alignment: { ...theme.alignment, song: { vertical } } });
      await slide.webContents.executeJavaScript(frame);
      const geometry = await slide.webContents.executeJavaScript(`(() => {
        const area = document.getElementById('content').getBoundingClientRect();
        const text = document.querySelector('.song-body').getBoundingClientRect();
        return { top: text.top, bottom: text.bottom, center: (text.top + text.bottom) / 2,
          areaTop: area.top, areaBottom: area.bottom, areaCenter: (area.top + area.bottom) / 2 };
      })()`);
      assert.ok(geometry.top >= geometry.areaTop - 1 && geometry.bottom <= geometry.areaBottom + 1);
      near(vertical === "top" ? geometry.top : geometry.center,
        vertical === "top" ? geometry.areaTop : geometry.areaCenter, "Song vertical alignment");
    }
    slide.webContents.send("set-theme", "dark");
    await slide.webContents.executeJavaScript(frame);
    assert.equal(await slide.webContents.executeJavaScript(`document.body.hasAttribute('data-custom-theme')`), false);
    console.log(`PASS: editor save, guides, padding, split, font override/inheritance, verse metadata, stable reference spacing across seven fonts, alignment, and resized slides. Screenshots: ${output}`);
    editor.destroy(); slide.destroy(); app.exit(0);
  } catch (error) { console.error(error); app.exit(1); }
});
