import { expect, test } from "vitest";
import { tagalogIssues, tagalogWarnings, unexplainedAcronyms } from "../../src/script/tagalog.js";

test("rin/din, raw/daw, rito/dito, roon/doon follow the sound before them", () => {
  expect(tagalogIssues("Sa Tondo rin itinatag. Ikaw raw. Bahay rito. Rizal din. Lang daw.")).toEqual([]);
  expect(tagalogIssues("Sa Tondo din itinatag.")).toEqual(['"Tondo din": after a vowel, w or y write "rin" (docs/TAGALOG_GUIDE.md §3)']);
  expect(tagalogIssues("Si Rizal rin.")).toEqual(['"Rizal rin": after a consonant write "din" (docs/TAGALOG_GUIDE.md §3)']);
  expect(tagalogIssues("Ikaw daw ang bida.")[0]).toContain('"Ikaw daw"');
  expect(tagalogIssues("Nasa bahay dito siya.")[0]).toContain('write "rito"');
  expect(tagalogIssues("Pumunta siya doon.")[0]).toContain('write "roon"');
  // a word that only follows punctuation (new clause) is not checked
  expect(tagalogIssues("Totoo. Doon nagsimula.")).toEqual([]);
});

test("English verbs need a hyphenated Tagalog prefix", () => {
  expect(tagalogIssues("Nagviral siya kahapon.")).toEqual(['"Nagviral": hyphenate the Tagalog prefix on an English word: "Nag-viral" (docs/TAGALOG_GUIDE.md §10)']);
  expect(tagalogIssues("Ifollow mo kami.")[0]).toContain('"I-follow"');
  expect(tagalogIssues("Nag-viral siya. I-follow mo kami. Patag ang lupa.")).toEqual([]);
});

test("a bare English call to action is flagged", () => {
  expect(tagalogIssues("Like, Share and Follow para sa iba pa.")).toEqual(['"Like, Share and Follow": use Tagalog affixes, e.g. "I-like, i-share at i-follow" (docs/TAGALOG_GUIDE.md §10)']);
  expect(tagalogIssues("I-like, i-share at i-follow para sa iba pang kuwento.")).toEqual([]);
});

test("digits directly before a Tagalog noun require the 'na' linker", () => {
  expect(tagalogIssues("Pangatlo ang Singapore sa 182 bansa na may 84 points.")).toEqual([
    '"182 bansa": add the Tagalog linker "na" between a number and a Tagalog noun: "182 na bansa" (docs/TAGALOG_GUIDE.md §7)',
  ]);
  expect(tagalogIssues("Pangatlo ang Singapore sa 182 na bansa na may 84 points.")).toEqual([]);
  expect(tagalogIssues("Noong 1951, ninakaw ang $400,000 na halaga.")).toEqual([]);
});

test("unexplained acronyms are flagged until spelled out on first mention", () => {
  expect(unexplainedAcronyms("Dahil dito, itinayo ang CPIB noong 1952.")).toHaveLength(1);
  expect(unexplainedAcronyms("Itinayo ang Corrupt Practices Investigation Bureau, o CPIB, noong 1952.")).toEqual([]);
  expect(unexplainedAcronyms("Nagbayad sila ng USD 100 sa TV.")).toEqual([]);
});

test("counted time is in English and ages use anyos", () => {
  expect(tagalogIssues("42 na araw matapos isampa ang kaso.")).toEqual([
    '"42 na araw": say counted time above 10 in English: "42 days" (docs/TAGALOG_GUIDE.md §10)',
  ]);
  expect(tagalogIssues("Makalipas ang 12 buwan at 11 taon.")).toEqual([
    '"12 buwan": say counted time above 10 in English: "12 months" (docs/TAGALOG_GUIDE.md §10)',
    '"11 taon": say counted time above 10 in English: "11 years" (docs/TAGALOG_GUIDE.md §10)',
  ]);
  expect(tagalogIssues("Siya ay 14 taong gulang.")).toEqual(['"14 taong gulang": write ages with "anyos": "14 anyos" (docs/TAGALOG_GUIDE.md §10)']);
  expect(tagalogIssues("42 days matapos isampa. Mga 14 anyos siya. Noong taong 900. Isang araw, makalipas ang ilang taon.")).toEqual([]);
});

const spoken = (t: string) => tagalogIssues(t, { narration: true });

test("narration writes 1 to 10 as Tagalog words", () => {
  expect(spoken("Mga 3 na pulis ang dumating.")).toEqual(['"3": write 1–10 as a Tagalog word: "tatlo", or "tatlong" before a noun (docs/TAGALOG_GUIDE.md §10)']);
  const words = ["isa", "dalawa", "tatlo", "apat", "lima", "anim", "pito", "walo", "siyam", "sampu"];
  words.forEach((w, i) => expect(spoken(`Umabot sila sa ${i + 1}.`)[0]).toContain(`"${w}"`));
  expect(spoken("Isa sa 4 ang bumalik, 1 lang ang buhay.")).toHaveLength(2);
  expect(spoken("Isa sa apat ang bumalik. Tatlong pulis at sampung bahay.")).toEqual([]);
});

test("counted time from 1 to 10 is Tagalog in narration, above 10 English", () => {
  expect(spoken("Makalipas ang 3 years.")).toEqual(['"3 years": say 1–10 in Tagalog: "tatlong taon" (docs/TAGALOG_GUIDE.md §10)']);
  expect(spoken("Tumagal ng 4 na araw.")[0]).toContain('"apat na araw"');
  expect(spoken("May 5 days pa sila.")[0]).toContain('"limang araw"');
  expect(spoken("Tatlong taon, tapos 42 days.")).toEqual([]);
});

test("figures that are not plain counts stay figures in narration", () => {
  for (const t of [
    "Noong March 5, 2025.", "Noong May 5 siya umalis.", "Ang 5 March 2025.", "Nagbayad ng ₱5 at $5 million.", "PHP 5 lang.", "Tumaas nang 5%.", "5 percent lang.",
    "Mga 5 milyon ang tao.", "May 1.5 ang sukat.", "Umabot ng 10,000 boto.", "Mga 5 km ang layo.", "Siya ay 5 anyos.", "Nasa edad na 7.",
    "Lumipad ang Apollo 8.", "Sa episode 3.", "Umalis ng 10 PM.", "Umalis ng 3:00.", "Score na 5-4.", "Ang ika-3 na hari.", "Mga 11 na bahay at 100 na tao.",
  ]) expect(spoken(t), t).toEqual([]);
});

test("only spoken text asks for number words; labels and titles may keep figures", () => {
  const out = tagalogWarnings([["hook", "Nahuli ang 3 na pulis."], ["beat b1", "Umabot sa 4."], ["TitleCard", "3 na pulis"], ["metadata.title", "5 na dahilan"]]);
  expect(out.map(w => w.split(":")[0])).toEqual(["hook", "beat b1"]);
});
