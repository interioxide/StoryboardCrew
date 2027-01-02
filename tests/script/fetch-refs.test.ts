import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test } from "vitest";
import { assertCommonsRealPhoto, classifySourceTier, isReliablePageHost, main, parseReferenceImages, resolveImageUrl } from "../../src/cli/fetch-refs.js";

const RESEARCH = `# Research

## Visual cues
- whatever

## Reference images
- robin_padilla: https://en.wikipedia.org/wiki/Robin_Padilla (photo year: 2022)
- andres_bonifacio: https://commons.wikimedia.org/wiki/File:Andres_Bonifacio_(1863-1897).jpg
- jose_rizal: https://upload.wikimedia.org/wikipedia/commons/a/a1/Jose_rizal.jpg
- rajah_lakandula: none (no authentic portrait exists)

## Hook ideas
- x
`;

test("parses the ## Reference images section: ids, URLs and 'none' entries", () => {
  expect(parseReferenceImages(RESEARCH)).toEqual([
    { id: "robin_padilla", url: "https://en.wikipedia.org/wiki/Robin_Padilla" },
    { id: "andres_bonifacio", url: "https://commons.wikimedia.org/wiki/File:Andres_Bonifacio_(1863-1897).jpg" },
    { id: "jose_rizal", url: "https://upload.wikimedia.org/wikipedia/commons/a/a1/Jose_rizal.jpg" },
    { id: "rajah_lakandula", url: null },
  ]);
  expect(parseReferenceImages("# Research\n\n## Visual cues\n- x\n")).toEqual([]);
});

test("resolves Wikipedia pages, Commons file pages and direct image URLs to a downloadable image", async () => {
  const fetchJson = async (u: string) => {
    expect(u).toBe("https://en.wikipedia.org/api/rest_v1/page/summary/Robin_Padilla");
    return { originalimage: { source: "https://upload.wikimedia.org/wikipedia/commons/1/12/Robin_Padilla_2022.jpg" } };
  };
  expect(await resolveImageUrl("https://en.wikipedia.org/wiki/Robin_Padilla", fetchJson)).toBe(
    "https://commons.wikimedia.org/wiki/Special:FilePath/Robin_Padilla_2022.jpg?width=800",
  );
  expect(await resolveImageUrl("https://commons.wikimedia.org/wiki/File:Andres_Bonifacio_(1863-1897).jpg", fetchJson)).toBe(
    "https://commons.wikimedia.org/wiki/Special:FilePath/Andres_Bonifacio_(1863-1897).jpg?width=800",
  );
  expect(await resolveImageUrl("https://upload.wikimedia.org/wikipedia/commons/a/a1/Jose_rizal.jpg", fetchJson)).toBe(
    "https://commons.wikimedia.org/wiki/Special:FilePath/Jose_rizal.jpg?width=800",
  );
  expect(await resolveImageUrl("https://example.org/photos/senator.png", fetchJson)).toBe("https://example.org/photos/senator.png");
  await expect(resolveImageUrl("https://example.org/about", fetchJson)).rejects.toThrow(/not an image/);
});

function video(research: string) {
  const dir = join(mkdtempSync(join(tmpdir(), "refs-")), "v");
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "research.md"), research);
  return dir;
}

test("downloads each reference into refs/<id>.<ext> and writes refs/index.md; 'none' is listed, not fetched", async () => {
  const dir = video(RESEARCH);
  const out: string[] = [];
  const code = await main([dir], {
    log: s => out.push(s), err: s => out.push(s),
    fetchJson: async () => ({ originalimage: { source: "https://upload.wikimedia.org/x/Robin.jpg" } }),
    fetchImage: async u => ({ contentType: u.includes(".png") ? "image/png" : "image/jpeg", bytes: Buffer.from("IMG") }),
  });
  expect(code).toBe(0);
  for (const id of ["robin_padilla", "andres_bonifacio", "jose_rizal"]) expect(existsSync(join(dir, "refs", `${id}.jpg`))).toBe(true);
  const index = readFileSync(join(dir, "refs", "index.md"), "utf8");
  expect(index).toContain("refs/robin_padilla.jpg");
  expect(index).toMatch(/rajah_lakandula: no reference image/);
});

test("a failed download is reported and exits 1; other references still download", async () => {
  const dir = video(RESEARCH);
  const out: string[] = [];
  const code = await main([dir], {
    log: s => out.push(s), err: s => out.push(s),
    fetchJson: async () => ({ originalimage: { source: "https://upload.wikimedia.org/x/Robin.jpg" } }),
    fetchImage: async u => {
      if (u.includes("Jose_rizal")) throw new Error("HTTP 404");
      return { contentType: "image/jpeg", bytes: Buffer.from("IMG") };
    },
  });
  expect(code).toBe(1);
  expect(out.join("\n")).toMatch(/jose_rizal: .*HTTP 404/);
  expect(existsSync(join(dir, "refs", "robin_padilla.jpg"))).toBe(true);
});

test("non-image responses are rejected; no section means nothing to do", async () => {
  const dir = video(RESEARCH);
  const out: string[] = [];
  const deps = {
    log: (s: string) => out.push(s), err: (s: string) => out.push(s),
    fetchJson: async () => ({}),
    fetchImage: async () => ({ contentType: "text/html", bytes: Buffer.from("<html>") }),
  };
  expect(await main([dir], deps)).toBe(1);
  expect(out.join("\n")).toMatch(/not an image \(text\/html\)/);
  expect(await main([video("# Research\n")], deps)).toBe(0);
  expect(await main([], deps)).toBe(3);
});

test("resolves Wikidata, Library of Congress, Met, Art Institute of Chicago, Cleveland Museum, and reliable og:image pages", async () => {
  const fetchJson = async (u: string) => {
    if (u.includes("Special:EntityData/Q1234.json")) {
      return { entities: { Q1234: { claims: { P18: [{ mainsnak: { datavalue: { value: "Manuel Quezon 1935.jpg" } } }] } } } };
    }
    if (u.includes("loc.gov/item/2003654321/?fo=json")) {
      return { item: { image_url: ["https://tile.loc.gov/small.svg", "https://tile.loc.gov/thumb.jpg", "https://tile.loc.gov/full.jpg"] } };
    }
    if (u.includes("collectionapi.metmuseum.org/public/collection/v1/objects/436535")) {
      return { primaryImageSmall: "https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg" };
    }
    if (u.includes("api.artic.edu/api/v1/artworks/27992")) {
      return { data: { image_id: "abc-123" }, config: { iiif_url: "https://www.artic.edu/iiif/2" } };
    }
    if (u.includes("openaccess-api.clevelandart.org/api/artworks/1944.90")) {
      return { data: { images: { web: { url: "https://openaccess-cdn.clevelandart.org/1944.90/1944.90_web.jpg" } } } };
    }
    throw new Error(`unexpected json url ${u}`);
  };
  const fetchHtml = async (u: string) => {
    if (u.includes("senate.gov.ph")) {
      return `<html><head><meta property="og:image" content="/photo/senator.jpg?w=600&amp;v=1" /></head></html>`;
    }
    if (u.includes("britannica.com")) {
      return `<html><head><meta name="twitter:image" content="https://cdn.britannica.com/portrait.jpg" /></head></html>`;
    }
    return "<html><head></head></html>";
  };

  expect(await resolveImageUrl("https://www.wikidata.org/wiki/Q1234", fetchJson, fetchHtml)).toBe(
    "https://commons.wikimedia.org/wiki/Special:FilePath/Manuel_Quezon_1935.jpg?width=800",
  );
  expect(await resolveImageUrl("https://www.loc.gov/item/2003654321/", fetchJson, fetchHtml)).toBe(
    "https://tile.loc.gov/full.jpg",
  );
  expect(await resolveImageUrl("https://www.metmuseum.org/art/collection/search/436535", fetchJson, fetchHtml)).toBe(
    "https://images.metmuseum.org/CRDImages/ep/web-large/DT1567.jpg",
  );
  expect(await resolveImageUrl("https://www.artic.edu/artworks/27992/sunday", fetchJson, fetchHtml)).toBe(
    "https://www.artic.edu/iiif/2/abc-123/full/843,/0/default.jpg",
  );
  expect(await resolveImageUrl("https://www.clevelandart.org/art/1944.90", fetchJson, fetchHtml)).toBe(
    "https://openaccess-cdn.clevelandart.org/1944.90/1944.90_web.jpg",
  );
  expect(await resolveImageUrl("https://web.senate.gov.ph/senators/bio", fetchJson, fetchHtml)).toBe(
    "https://web.senate.gov.ph/photo/senator.jpg?w=600&v=1",
  );
  expect(await resolveImageUrl("https://www.britannica.com/biography/Jose-Rizal", fetchJson, fetchHtml)).toBe(
    "https://cdn.britannica.com/portrait.jpg",
  );
  await expect(resolveImageUrl("https://untrusted-blog.example.com/post", fetchJson, fetchHtml)).rejects.toThrow(/not an image/);
});

test("expanded reliable hosts and source tier classification", () => {
  for (const host of [
    "www.iwm.org.uk", "www.bundesarchiv.de", "dp.la", "picryl.com", "openverse.org",
    "filipinaslibrary.org.ph", "www.bbc.com", "news.abs-cbn.com", "www.rappler.com",
    "www.gmanetwork.com", "www.esa.int", "up.edu.ph", "www.fifa.com", "www.go.jp",
  ]) {
    expect(isReliablePageHost(host), host).toBe(true);
  }
  expect(isReliablePageHost("random-blog-example.xyz")).toBe(false);
  expect(classifySourceTier("https://commons.wikimedia.org/wiki/File:A.jpg")).toBe("open-license");
  expect(classifySourceTier("https://picryl.com/media/123")).toBe("open-license");
  expect(classifySourceTier("https://www.iwm.org.uk/collections/item/123")).toBe("archive");
  expect(classifySourceTier("https://www.bbc.com/news/world-123")).toBe("institutional");
  expect(classifySourceTier("https://example.org/portrait.jpg")).toBe("direct");
});

test("photo-mode rejects non-photographic Commons files and writes refs/manifest.json", async () => {
  expect(() => assertCommonsRealPhoto("Portrait_painting.jpg", {
    mime: "image/jpeg",
    categories: ["Oil paintings of men"],
  })).toThrow(/non-photograph/i);
  expect(() => assertCommonsRealPhoto("Hero.svg", {
    mime: "image/svg+xml",
    categories: ["Portraits"],
  })).toThrow(/non-photo MIME/i);
  expect(() => assertCommonsRealPhoto("Person_2022.jpg", {
    mime: "image/jpeg",
    categories: ["Photographs of politicians"],
  })).not.toThrow();

  const dir = video(`# Research\n\n## Reference images\n- real_person: https://commons.wikimedia.org/wiki/File:Real_Person_2020.jpg\n- painted_king: https://commons.wikimedia.org/wiki/File:Painted_King.jpg\n`);
  writeFileSync(join(dir, "brief.md"), "# Brief\nTopic: Test\nPhotoHeads: on\n");
  const out: string[] = [];
  const code = await main([dir], {
    log: s => out.push(s),
    err: s => out.push(s),
    fetchJson: async u => {
      if (u.includes("Real_Person_2020.jpg")) {
        return {
          query: {
            pages: {
              "1": {
                imageinfo: [{ mime: "image/jpeg", extmetadata: { LicenseShortName: { value: "CC BY-SA 4.0" }, Artist: { value: "<span>Photographer</span>" } } }],
                categories: [{ title: "Category:Photographs of people" }],
              },
            },
          },
        };
      }
      return {
        query: {
          pages: {
            "2": {
              imageinfo: [{ mime: "image/jpeg", extmetadata: { LicenseShortName: { value: "Public domain" } } }],
              categories: [{ title: "Category:Oil paintings" }],
            },
          },
        },
      };
    },
    fetchImage: async () => ({ contentType: "image/jpeg", bytes: Buffer.from("IMG") }),
  });
  expect(code).toBe(1);
  expect(existsSync(join(dir, "refs", "real_person.jpg"))).toBe(true);
  expect(existsSync(join(dir, "refs", "painted_king.jpg"))).toBe(false);
  const manifest = JSON.parse(readFileSync(join(dir, "refs", "manifest.json"), "utf8"));
  expect(manifest.photoMode).toBe(true);
  const realEntry = manifest.entries.find((e: { id: string }) => e.id === "real_person");
  const paintedEntry = manifest.entries.find((e: { id: string }) => e.id === "painted_king");
  expect(realEntry).toMatchObject({ status: "ok", sourceTier: "open-license", license: "CC BY-SA 4.0", credit: "Photographer" });
  expect(paintedEntry.status).toBe("failed");
  expect(paintedEntry.error).toMatch(/non-photograph/i);
});

test("reaction variants are linked to their person and never fail the step", async () => {
  const dir = video(`# Research\n\n## Reference images\n- jane_doe_shocked: https://example.org/main.jpg\n- jane_doe: https://example.org/main.jpg\n- jane_doe_happy: https://example.org/happy.jpg\n- jane_doe_serious: https://example.org/broken.jpg\n- jane_doe_left: none (no side photo)\n- jane_doe_young: https://example.org/young.jpg\n- john_left: https://example.org/john.jpg\n`);
  const out: string[] = [];
  const code = await main([dir], {
    log: s => out.push(s),
    err: s => out.push(s),
    fetchJson: async () => ({}),
    fetchImage: async u => {
      if (u.includes("broken")) throw new Error("HTTP 404");
      return { contentType: "image/jpeg", bytes: Buffer.from("IMG") };
    },
  });
  expect(code).toBe(0);
  const entries: Array<{ id: string; person?: string; variant?: string; status: string; error?: string }> =
    JSON.parse(readFileSync(join(dir, "refs", "manifest.json"), "utf8")).entries;
  const by = (id: string) => entries.find(e => e.id === id)!;
  expect(by("jane_doe_happy")).toMatchObject({ person: "jane_doe", variant: "happy", status: "ok" });
  expect(by("jane_doe_serious")).toMatchObject({ variant: "serious", status: "failed" });
  expect(by("jane_doe_left")).toMatchObject({ variant: "left", status: "none" });
  expect(by("jane_doe_shocked").error).toMatch(/duplicate/);
  expect(by("jane_doe").status).toBe("ok");
  for (const id of ["jane_doe", "jane_doe_young", "john_left"]) expect(by(id).variant).toBeUndefined();
});

test("photo-mode judges the subject of a Commons photo, not what stands beside the person", () => {
  const check = (file: string, ...categories: string[]) => () => assertCommonsRealPhoto(file, { mime: "image/jpeg", categories });
  for (const ok of [
    "Politicians with the national flag of the United States in background",
    "Flags of the Philippines in the background",
    "People holding flags",
    "Barack Obama at the Washington Monument",
    "Men in front of statues",
    "Flag officers of the United States Navy",
    "Disaster relief in the Philippines",
  ]) expect(check("Person_2020.jpg", ok), ok).not.toThrow();
  expect(check("Jane_Doe_with_flag.jpg")).not.toThrow();
  for (const bad of [
    "Flags of the Philippines", "Statues of Jose Rizal", "Statues in Manila with flags", "Busts at the Louvre",
    "Jose Rizal on stamps", "Banknotes of the Philippines", "Paintings of men with flags", "Portraits with oil on canvas",
    "Drawings in background", "AI-generated images",
  ]) expect(check("Person_2020.jpg", bad), bad).toThrow(/non-photograph/i);
  expect(check("Statue_of_Jane_Doe.jpg")).toThrow(/statue/i);
});
