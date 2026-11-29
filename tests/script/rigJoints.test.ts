import { expect, test } from "vitest";
import { frameFor } from "../../src/render/format.js";
import { actorJointErrors } from "../../src/script/rigJoints.js";

const S = 'stroke="#1D1D1F" stroke-width="7"';
/** A simple standing rig: torso 400..680 x 700..1100, neck base (540 700), shoulders (420 730) / (660 730). */
function rig(o: { armL?: string; head?: string; headPivot?: string; armLPivot?: string } = {}): string {
  const armL = o.armL ?? `<path d="M430 720 L380 740 L340 900 L360 980 L390 975 L400 900 L440 790 Z" fill="#EEE" ${S}/><circle cx="372" cy="1000" r="30" fill="#C88" ${S}/>`;
  const head = o.head ?? `<rect x="515" y="640" width="50" height="80" fill="#C88" ${S}/><circle cx="540" cy="560" r="90" fill="#C88" ${S}/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1920">
  <rect width="1080" height="1920" fill="#123"/>
  <g transform="translate(0 0)"><g id="char-1-body">
    <g id="char-1-arm-l" data-pivot="${o.armLPivot ?? "420 730"}">${armL}</g>
    <g id="char-1-arm-r" data-pivot="660 730"><path d="M650 720 L700 740 L740 900 L720 980 L690 975 L680 900 L640 790 Z" fill="#EEE" ${S}/><circle cx="708" cy="1000" r="30" fill="#C88" ${S}/></g>
    <g id="char-1-torso"><path d="M420 700 L660 700 L680 1100 L400 1100 Z" fill="#EEE" ${S}/></g>
    <g id="char-1-head"${o.headPivot === "none" ? "" : ` data-pivot="${o.headPivot ?? "540 700"}"`}>${head}<g id="char-1-fx"><path d="M700 450 L740 420" ${S}/></g></g>
  </g></g></svg>`;
}

test("a connected rig passes (comic fx lines around the head are ignored)", () => {
  expect(actorJointErrors(rig(), "char-1")).toEqual([]);
});

test("a hand drawn apart from its arm is a detached piece", () => {
  const armL = `<path d="M430 720 L380 740 L340 900 L360 980 L390 975 L400 900 L440 790 Z" fill="#EEE" ${S}/><circle cx="250" cy="1060" r="30" fill="#C88" ${S}/>`;
  expect(actorJointErrors(rig({ armL }), "char-1")).toEqual([
    expect.stringMatching(/^char-1-arm-l has 1 detached piece/),
  ]);
});

test("a head floating above the shoulders (neck gap) is reported", () => {
  const head = `<circle cx="540" cy="520" r="90" fill="#C88" ${S}/>`;
  expect(actorJointErrors(rig({ head }), "char-1")).toEqual([
    expect.stringMatching(/^char-1-head is not drawn at its neck base \(data-pivot 540 700\)/),
  ]);
});

test("a shoulder pivot in empty space beside the torso is reported", () => {
  const armL = `<path d="M300 720 L250 740 L210 900 L230 980 L260 975 L270 900 L310 790 Z" fill="#EEE" ${S}/>`;
  const errs = actorJointErrors(rig({ armL, armLPivot: "300 730" }), "char-1");
  expect(errs).toEqual([expect.stringMatching(/^char-1-arm-l's shoulder socket \(data-pivot 300 730\) is not on char-1-torso/)]);
});

test("a head or arm without data-pivot is reported", () => {
  expect(actorJointErrors(rig({ headPivot: "none" }), "char-1")).toEqual([
    'char-1-head has no data-pivot: put data-pivot="X Y" at its neck base (SVG viewBox coordinates)',
  ]);
});

test("the frame argument defaults to 9:16 and a 16:9 frame still checks a rig that has its viewBox", () => {
  const wide = rig().replace('viewBox="0 0 1080 1920"', 'viewBox="0 0 1920 1080"');
  expect(actorJointErrors(rig(), "char-1")).toEqual(actorJointErrors(rig(), "char-1", frameFor("short-9x16")));
  expect(actorJointErrors(wide, "char-1", frameFor("landscape-16x9"))).toBeInstanceOf(Array);
});
