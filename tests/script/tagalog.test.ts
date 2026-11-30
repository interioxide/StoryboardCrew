import { expect, test } from "vitest";
import { tagalogIssues, unexplainedAcronyms } from "../../src/script/tagalog.js";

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
