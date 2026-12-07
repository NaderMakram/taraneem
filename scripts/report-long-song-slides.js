"use strict";

// Usage: node scripts/report-long-song-slides.js [database.json] [report.md]
const fs = require("node:fs");
const path = require("node:path");

const root = path.resolve(__dirname, "..");
const input = path.resolve(process.argv[2] || path.join(root, "src/taraneemDB.json"));
const output = path.resolve(process.argv[3] || path.join(root, "reports/long-song-slides.md"));
const limit = 5;
const songs = JSON.parse(fs.readFileSync(input, "utf8"));
if (!Array.isArray(songs)) throw new Error("The song database must be an array.");

const matches = [];
const warnings = [];
let totalSlides = 0;
const escapeMarkdown = (value) => String(value).replace(/[\\`*_{}\[\]<>#|]/g, "\\$&").replace(/\r?\n/g, " ");

for (const [songIndex, song] of songs.entries()) {
  if (!song || typeof song !== "object" || Array.isArray(song)) {
    warnings.push(`Song ${songIndex + 1}: expected an object.`);
    continue;
  }
  const title = typeof song.title === "string" && song.title.trim() ? song.title : "Untitled";
  const slides = [];

  function inspectSlide(value, location) {
    if (typeof value !== "string") {
      warnings.push(`Song ${songIndex + 1} (${title}), ${location}: expected a slide string.`);
      return;
    }
    totalSlides++;
    const lines = value.split(/\r\n|\r|\n/);
    if (lines.length > limit) slides.push({ location, lines });
  }

  if (song.chorus != null) {
    if (!Array.isArray(song.chorus)) {
      warnings.push(`Song ${songIndex + 1} (${title}): expected chorus to be an array.`);
    } else {
      song.chorus.forEach((slide, index) => inspectSlide(slide, `Chorus, slide ${index + 1}`));
    }
  }
  if (song.verses != null) {
    if (!Array.isArray(song.verses)) {
      warnings.push(`Song ${songIndex + 1} (${title}): expected verses to be an array.`);
    } else {
      song.verses.forEach((verse, verseIndex) => {
        if (typeof verse === "string") {
          inspectSlide(verse, `Verse ${verseIndex + 1}, slide 1`);
        } else if (Array.isArray(verse)) {
          verse.forEach((slide, slideIndex) => inspectSlide(slide, `Verse ${verseIndex + 1}, slide ${slideIndex + 1}`));
        } else {
          warnings.push(`Song ${songIndex + 1} (${title}), verse ${verseIndex + 1}: expected an array or slide string.`);
        }
      });
    }
  }
  if (slides.length) matches.push({ songIndex, title, slides });
}

const matchedSlides = matches.reduce((total, song) => total + song.slides.length, 0);
const report = [
  "# Song slides with more than five lines", "",
  "## Summary", "",
  `- Songs scanned: ${songs.length}`,
  `- Slides scanned: ${totalSlides}`,
  `- Songs with long slides: ${matches.length}`,
  `- Slides with more than ${limit} lines: ${matchedSlides}`,
  `- Entries requiring manual review: ${warnings.length}`,
  "- Line count includes empty lines; verse and slide numbers start at 1.", "",
];
if (matches.length) {
  for (const song of matches) {
    const locations = song.slides.map((slide) => `${slide.location}: ${slide.lines.length} lines`).join("; ");
    report.push(`- [${escapeMarkdown(song.title)}](#song-${song.songIndex + 1}) (database entry ${song.songIndex + 1}) — ${locations}`);
  }
} else report.push("No slides exceed the limit.");

report.push("", "## Details", "");
for (const song of matches) {
  report.push(`<a id="song-${song.songIndex + 1}"></a>`, `### ${escapeMarkdown(song.title)} (database entry ${song.songIndex + 1})`, "");
  for (const slide of song.slides) {
    report.push(`**${slide.location} — ${slide.lines.length} lines**`, "", ...slide.lines.map((line) => `> ${escapeMarkdown(line)}  `), "");
  }
}
if (warnings.length) {
  report.push("## Entries requiring manual review", "", ...warnings.map((warning) => `- ${escapeMarkdown(warning)}`), "");
}
fs.mkdirSync(path.dirname(output), { recursive: true });
fs.writeFileSync(output, report.join("\n") + "\n");
console.log(`Scanned ${songs.length} songs and ${totalSlides} slides. Found ${matchedSlides} long slides in ${matches.length} songs; ${warnings.length} entries require manual review.`);
console.log(`Report: ${output}`);
