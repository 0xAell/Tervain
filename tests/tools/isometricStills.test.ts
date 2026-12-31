import vm from 'node:vm';
import { expect, it } from 'vitest';
// @ts-expect-error This standalone sampler is also injected into real pages as source text.
import { observeIsometricFrames } from '../../tools/isometric-play-gate.mjs';

function run(record: boolean, fail = false) {
  const copies: number[] = [],
    encodes: number[] = [];
  const gl = {
    getExtension: () => ({}),
    getParameter: () => 'test device',
    ...Object.fromEntries(
      ['texImage2D', 'texSubImage2D', 'texImage3D', 'texSubImage3D', 'bufferData', 'bufferSubData'].map((name) => [
        name,
        () => {},
      ])
    ),
  };
  const canvas = { frame: 0, width: 100, clientWidth: 100 };
  const scene = {
    renderedFrames: 0,
    context: { canvas, drawImage() {} },
    atlas: { draw() {} },
    ground: { gpu: { gl } },
    water: { tracks: new Map() },
    center: { x: 4, y: 5 },
    render() {
      canvas.frame = ++this.renderedFrames;
    },
  };
  const valley = { player: { x: 0, z: 3 } };
  const timeline = { currentTime: 0 };
  const context = vm.createContext({
    window: { requestAnimationFrame() {}, tervain: { scene, valley } },
    performance,
    PerformanceObserver: class {
      observe() {}
    },
    document: {
      timeline,
      createElement() {
        let pixel = -1;
        return {
          getContext: () => ({
            drawImage(source: typeof canvas, ...bounds: number[]) {
              expect(bounds).toEqual([0, 0, 480, 270]);
              pixel = source.frame;
              copies.push(pixel);
            },
          }),
          toDataURL(type: string, quality: number) {
            expect([type, quality]).toEqual(['image/jpeg', 0.72]);
            encodes.push(pixel);
            if (fail) throw new Error('encoder stopped');
            return 'data:image/jpeg;base64,' + pixel;
          },
        };
      },
    },
  });
  vm.runInContext('(' + observeIsometricFrames.toString() + ')(' + record + ', () => 0)', context);
  const gate = context.window.__gate;
  gate.phase = 'footbridge';
  for (let i = 1; i <= 20; ++i) {
    timeline.currentTime += 33;
    valley.player.x = i;
    scene.render();
  }
  gate.phase = 'end';
  return { copies, encodes, gate };
}

it('holds distinct thumbnails through playback and encodes only at the end', () => {
  const { copies, encodes, gate } = run(true);
  const frames = [1, 3, 5, 7, 9, 11, 13, 15];
  expect(copies).toEqual(frames);
  expect(encodes).toEqual([]);
  expect(gate.samples).toHaveLength(20);
  expect(gate.samples.flatMap((row: number[], i: number) => (row[14] ? [i] : []))).toEqual(frames);
  gate.finishStills();
  gate.finishStills();
  expect(encodes).toEqual(frames);
  expect(gate.shots).toEqual(
    frames.map((n) => ({
      phase: 'footbridge',
      t: 33 * n,
      ms: 33,
      hero: [n, 3],
      camera: [4, 5],
      image: 'data:image/jpeg;base64,' + n,
    }))
  );
});
it('skips the thumbnails on timing-only runs', () => {
  const { copies, encodes, gate } = run(false);
  expect(copies).toEqual([]);
  expect(encodes).toEqual([]);
  expect(gate.shots).toHaveLength(0);
  expect(gate.samples.every((row: number[]) => row[14] === 0)).toBe(true);
});
it('propagates a still encoder failure', () => {
  const { gate } = run(true, true);
  expect(() => gate.finishStills()).toThrow('encoder stopped');
});
it('refuses to encode until the last recorded movement is over', () => {
  const { gate, encodes } = run(true);
  gate.phase = 'bow';
  expect(() => gate.finishStills()).toThrow('during playback');
  expect(encodes).toHaveLength(0);
});
