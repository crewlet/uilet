/**
 * The mark's Christmas scenes.
 *
 * They stand where the brand mark stands, so the first rule is that they are
 * the mark whenever nothing plays. The rest is held on the numbers the scenes
 * are made of: nothing jumps between two frames, one scene ends where the next
 * begins, and all of it stays inside the room it is given.
 */

import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { describe, it } from 'node:test';

import { CrewletChristmas } from '../dist/christmas.js';
import { markPaths } from '../scripts/mark.mjs';
import { FULL_ROOM, LENGTH, STAND, lengthOf, poseAt, roomFor } from '../src/christmasScenes.ts';
import { PACKAGE, attribute, render } from './support.mjs';

/** Every order the scenes play in. */
const RUNS = [
  ['hat', 'snow'],
  ['rise', 'snow'],
  ['don', 'skate'],
  ['doff', 'snow'],
];
const FRAME = 1 / 60;

/** Every pose of a run of clips, a frame apart. */
const framesOf = (clips, room) =>
  Array.from({ length: Math.ceil(lengthOf(clips) / FRAME) + 1 }, (_, i) => ({ t: i * FRAME, pose: poseAt(clips, i * FRAME, room) }));

/** Two angles apart, the short way round. */
const between = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

describe('the mark at Christmas', () => {
  it('is the mark, in its own frame, until something plays', async () => {
    const markup = render(CrewletChristmas, {});
    const mark = markPaths(await readFile(resolve(PACKAGE, 'svg/crewlet-icon.svg'), 'utf8'));
    const [, drawn] = /<g data-part="mark" display="inline">(.*?)<\/g>/.exec(markup);
    assert.deepEqual([...drawn.matchAll(/ d="([^"]+)"/g)].map((match) => match[1]), mark);
    assert.equal(attribute(markup, 'viewBox'), '0 0 1467 978');
    for (const part of ['line0', 'snowman', 'nose', 'lids', 'crewlet', 'hat', 'chip0']) {
      assert.match(markup, new RegExp(`data-part="${part}"[^>]*display="none"`), `${part} shows before anything plays`);
    }
  });

  it('is not there yet when it is to come up from behind an edge', () => {
    assert.match(render(CrewletChristmas, { entrance: 'rise' }), /data-part="mark" display="none"/);
    assert.match(render(CrewletChristmas, { entrance: 'rise', opening: false }), /data-part="mark" display="inline"/);
  });

  it('is decoration, and puts no style in the document', () => {
    const markup = render(CrewletChristmas, { className: 'logo-mark' });
    assert.equal(attribute(markup, 'aria-hidden'), 'true');
    assert.match(attribute(markup, 'class'), /\bcrewlet-christmas\b.*\blogo-mark\b/);
    assert.doesNotMatch(markup, /<style|\sstyle=/);
  });
});

describe('the Christmas scenes', () => {
  it('start and end on the mark, or on the skates', () => {
    const own = ['x', 'y', 'lean', 'tall', 'turn', 'eyes', 'armL', 'armR', 'legL', 'legR'];
    for (const run of RUNS) {
      const pose = poseAt(run, lengthOf(run));
      for (const key of own) {
        const off = key === 'turn' ? between(pose.turn, 0) : Math.abs(pose[key] - STAND[key]);
        assert.ok(off < 1e-9, `${run.join(', ')} ends with ${key} ${pose[key]}`);
      }
      assert.equal(pose.skates, run.at(-1) === 'skate' ? 1 : 0);
    }
  });

  it('never jump from one frame to the next', () => {
    // The most each part moves in a sixtieth of a second, in scene units, degrees and shares.
    // The snowman is left out where it bursts, which is meant to be sudden.
    const most = { x: 7, y: 5, lean: 9, tall: 0.15, armL: 26, armR: 26, legL: 18, legR: 18, skates: 0.6, sway: 2 };
    for (const run of RUNS) {
      const frames = framesOf(run, FULL_ROOM);
      for (let i = 1; i < frames.length; i += 1) {
        const { t, pose } = frames[i];
        const before = frames[i - 1].pose;
        const at = `${run.join(', ')} at ${t.toFixed(2)}`;
        for (const [key, limit] of Object.entries(most)) {
          assert.ok(Math.abs(pose[key] - before[key]) <= limit, `${key} jumps from ${before[key]} to ${pose[key]}, ${at}`);
        }
        assert.ok(between(pose.turn, before.turn) <= 0.62, `the turn jumps, ${at}`);
        if (pose.hat && before.hat) {
          assert.ok(Math.hypot(pose.hat.x - before.hat.x, pose.hat.y - before.hat.y) <= 9, `the hat jumps, ${at}`);
        }
        pose.balls.forEach((ball, k) => {
          const was = before.balls[k];
          if (was) assert.ok(Math.hypot(ball.x - was.x, ball.y - was.y) <= 9, `ball ${k} jumps, ${at}`);
        });
      }
    }
  });

  it('take up where the last one left off', () => {
    for (const [before, after] of [
      ['snow', 'don'],
      ['don', 'skate'],
      ['skate', 'doff'],
      ['doff', 'snow'],
      ['hat', 'snow'],
      ['rise', 'snow'],
    ]) {
      const end = poseAt([before], LENGTH[before]);
      const start = poseAt([after], 0);
      for (const key of ['x', 'y', 'lean', 'tall', 'armL', 'armR', 'skates']) {
        assert.ok(Math.abs(end[key] - start[key]) < 1e-9, `${key} goes from ${end[key]} to ${start[key]} between ${before} and ${after}`);
      }
      const [from, to] = [end.hat ?? {}, start.hat ?? {}];
      assert.deepEqual(Object.keys(from), Object.keys(to), `the hat changes hands between ${before} and ${after}`);
      for (const key of Object.keys(from)) assert.ok(Math.abs(from[key] - to[key]) < 0.01, `the hat moves between ${before} and ${after}`);
      assert.equal(start.balls.length, before === 'snow' ? end.balls.length : 0);
    }
  });

  it('have a drawing for every bit of snow and ice in the air, and none to spare', () => {
    const drawn = render(CrewletChristmas, {}).match(/data-part="chip\d+"/g).length;
    const most = Math.max(...RUNS.flatMap((run) => framesOf(run, FULL_ROOM).map(({ pose }) => pose.chips.length)));
    assert.equal(drawn, most);
  });

  it('stay inside the room there is', () => {
    // Crewlet is 31 wide to its left and stands 52 high with its hat and skates on.
    for (const [left, above] of [
      [130, 90],
      [83, 80],
      [70, 66],
    ]) {
      const room = roomFor(left, above);
      for (const { t, pose } of framesOf(['don', 'skate'], room)) {
        assert.ok(31 - pose.x <= left - 4, `${31 - pose.x} to the left of ${left} at ${t.toFixed(2)}`);
        if (t > LENGTH.don) assert.ok(52 - pose.y <= above - 4, `${52 - pose.y} above ${above} at ${t.toFixed(2)}`);
      }
    }
    assert.deepEqual(roomFor(1000, 1000), FULL_ROOM);
  });
});
