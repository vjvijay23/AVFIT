/* Deterministic functional checks for the GPS distance and route utilities.
 * Run with: node scripts/test-gps-functional.cjs
 */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

function loadTypeScript(relativePath) {
  const absolutePath = path.resolve(__dirname, '..', relativePath);
  const source = fs.readFileSync(absolutePath, 'utf8');
  const { outputText, diagnostics = [] } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
    reportDiagnostics: true,
  });
  const errors = diagnostics.filter((item) => item.category === ts.DiagnosticCategory.Error);
  assert.equal(errors.length, 0, `TypeScript transpile errors in ${relativePath}`);
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', outputText)(require, loaded, loaded.exports);
  return loaded.exports;
}

const gps = loadTypeScript('src/modules/walking-analyzer/services/HaversineCalculator.ts');
const route = loadTypeScript('src/utils/routeRendering.ts');

const base = { latitude: 13, longitude: 80, altitude: 0, accuracy: 5, speed: 0, timestamp: 1000 };
const atNorth = (meters, overrides = {}) => ({
  ...base,
  latitude: base.latitude + meters / 111195,
  timestamp: base.timestamp + 10000,
  ...overrides,
});

const checks = [
  ['GPS-01', 'First accurate fix is accepted and starts route with zero added distance', () => {
    const result = gps.filterAndComputeIncrementalDistance(null, base);
    assert.deepEqual(result, { accepted: true, incrementalDistanceMeters: 0 });
  }],
  ['GPS-02', 'Haversine distance for about 111.2 m northward is within 0.2 m', () => {
    const distance = gps.calculateHaversineDistanceMeters(13, 80, 13.001, 80);
    assert.ok(Math.abs(distance - 111.195) < 0.2, `actual ${distance}`);
  }],
  ['GPS-03', 'Poor accuracy above 25 m is rejected with zero added distance', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(15, { accuracy: 25.01 }));
    assert.deepEqual(result, { accepted: false, reason: 'low_accuracy', incrementalDistanceMeters: 0 });
  }],
  ['GPS-04', 'Zero accuracy is rejected rather than treated as a perfect fix', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(15, { accuracy: 0 }));
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'low_accuracy');
    assert.equal(result.incrementalDistanceMeters, 0);
  }],
  ['GPS-05', 'Stationary drift below 2.5 m at under 0.4 m/s is rejected', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(2, { speed: 0.2 }));
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'stationary_noise');
    assert.equal(result.incrementalDistanceMeters, 0);
  }],
  ['GPS-06', 'Walking movement above the stationary threshold is accepted', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(10, { speed: 1.1 }));
    assert.equal(result.accepted, true);
    assert.ok(result.incrementalDistanceMeters > 9.9 && result.incrementalDistanceMeters < 10.1);
  }],
  ['GPS-07', 'A displacement at the 2.5 m boundary is accepted when moving', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(2.6, { speed: 0.5 }));
    assert.equal(result.accepted, true);
    assert.ok(result.incrementalDistanceMeters > 2.5);
  }],
  ['GPS-08', 'A moving fix at the exact 25 m accuracy limit is accepted', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(10, { accuracy: 25, speed: 1 }));
    assert.equal(result.accepted, true);
    assert.ok(result.incrementalDistanceMeters > 9.9);
  }],
  ['GPS-09', 'A jump implying over 45 m/s is rejected with zero distance', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, {
      ...base, latitude: base.latitude + 0.01, timestamp: base.timestamp + 1000, speed: 3,
    });
    assert.equal(result.accepted, false);
    assert.equal(result.reason, 'impossible_speed_jump');
    assert.equal(result.incrementalDistanceMeters, 0);
  }],
  ['GPS-10', 'Zero reported speed falls back to calculated movement speed for a real displacement', () => {
    const result = gps.filterAndComputeIncrementalDistance(base, atNorth(10, { speed: 0 }));
    assert.equal(result.accepted, true);
  }],
  ['GPS-11', 'Pace remains unavailable below 15 m or 3 seconds', () => {
    assert.equal(gps.computePaceSecondsPerKm(14.9, 60), 0);
    assert.equal(gps.computePaceSecondsPerKm(100, 2.9), 0);
    assert.equal(gps.formatPace(0), '--:-- /km');
  }],
  ['GPS-12', 'Average pace for 1 km in 5 minutes is 5:00 per km', () => {
    const pace = gps.computePaceSecondsPerKm(1000, 300);
    assert.equal(pace, 300);
    assert.equal(gps.formatPace(pace), '5:00 /km');
  }],
  ['GPS-13', 'Non-finite and over-one-hour pace values do not display as valid pace', () => {
    assert.equal(gps.formatPace(Number.NaN), '--:-- /km');
    assert.equal(gps.formatPace(Number.POSITIVE_INFINITY), '--:-- /km');
    assert.equal(gps.formatPace(3601), '--:-- /km');
  }],
  ['GPS-14', 'Elapsed duration clamps negative input to zero and formats hours consistently', () => {
    assert.equal(gps.formatElapsedSeconds(-1), '00:00');
    assert.equal(gps.formatElapsedSeconds(3661), '01:01:01');
  }],
  ['GPS-15', 'Distance display uses meters below 1 km and two decimal km from 1 km upward', () => {
    assert.equal(gps.formatDistance(999), '999 m');
    assert.equal(gps.formatDistance(1000), '1.00 km');
  }],
  ['GPS-16', 'Route renderer preserves order and both endpoints for a long sampled route', () => {
    const points = Array.from({ length: 1501 }, (_, index) => ({ index }));
    const sampled = route.sampleRouteForRendering(points, 1200);
    assert.equal(sampled.length, 1200);
    assert.equal(sampled[0].index, 0);
    assert.equal(sampled.at(-1).index, 1500);
    assert.ok(sampled.every((point, index) => index === 0 || sampled[index - 1].index < point.index));
  }],
  ['GPS-17', 'Short routes including street turns are copied without dropping points', () => {
    const points = [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }];
    assert.deepEqual(route.sampleRouteForRendering(points, 1200), points);
  }],
  ['GPS-18', 'Small max-point settings preserve the final endpoint', () => {
    const points = [{ index: 0 }, { index: 1 }, { index: 2 }, { index: 3 }];
    assert.deepEqual(route.sampleRouteForRendering(points, 1), [{ index: 3 }]);
  }],
  ['GPS-19', 'The first accurate fix after a pause anchors the resumed segment without adding paused distance', () => {
    const beforePause = base;
    const firstAfterResume = {
      ...base,
      latitude: base.latitude + 0.001,
      timestamp: base.timestamp + 120000,
      speed: 0,
    };
    const result = gps.filterAndComputeIncrementalDistance(null, firstAfterResume);
    assert.equal(result.accepted, true);
    assert.equal(result.incrementalDistanceMeters, 0);
    assert.notEqual(firstAfterResume.latitude, beforePause.latitude);
  }],
  ['GPS-20', 'Both on-screen and Walking Analyzer recorders use the shared filter and reset their anchor on pause', () => {
    const root = path.resolve(__dirname, '..');
    const screenRecorder = fs.readFileSync(path.join(root, 'src/hooks/useLocationTracker.ts'), 'utf8');
    const walkingAnalyzer = fs.readFileSync(path.join(root, 'src/modules/walking-analyzer/services/WalkingForegroundService.ts'), 'utf8');
    assert.match(screenRecorder, /filterAndComputeIncrementalDistance\s*\(/);
    assert.match(screenRecorder, /lastAcceptedPoint\.current\s*=\s*null/);
    assert.match(walkingAnalyzer, /filterAndComputeIncrementalDistance\s*\(/);
    assert.match(walkingAnalyzer, /this\.lastValidPoint\s*=\s*null/);
  }],
];

const results = [];
for (const [id, title, run] of checks) {
  try {
    run();
    results.push({ id, title, status: 'PASS', actual: 'Matched expected behavior.' });
  } catch (error) {
    results.push({ id, title, status: 'FAIL', actual: error.message });
  }
}

const failed = results.filter((item) => item.status !== 'PASS');
process.stdout.write(`${JSON.stringify({ suite: 'GPS calculation and route rendering', total: results.length, passed: results.length - failed.length, failed: failed.length, results }, null, 2)}\n`);
if (failed.length) process.exitCode = 1;
