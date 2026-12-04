/**
 * Скрипт динамического анализа для проектов на Node.js.
 * Использует perf_hooks + встроенный V8 CPU Profiler (node:inspector) для анализа CPU
 * и process.memoryUsage() / v8.getHeapStatistics() для анализа кучи V8 и утечек буферов.
 */
"use strict";

const path = require("path");
const inspector = require("inspector");
const v8 = require("v8");
const { performance } = require("perf_hooks");

function runWithCpuProfiler(fn) {
  const session = new inspector.Session();
  session.connect();

  let profile = null;
  let result = null;
  let memBefore = null;
  let memAfter = null;
  let t0 = 0;
  let t1 = 0;

  session.post("Profiler.enable", () => {
    session.post("Profiler.setSamplingInterval", { interval: 100 }, () => {
      session.post("Profiler.start", () => {
        if (global.gc) {
          global.gc();
        }
        memBefore = process.memoryUsage();
        t0 = performance.now();
        result = fn();
        t1 = performance.now();
        memAfter = process.memoryUsage();

        session.post("Profiler.stop", (err, params) => {
          if (!err && params && params.profile) {
            profile = params.profile;
          }
        });
      });
    });
  });

  session.disconnect();
  return { result, memBefore, memAfter, elapsedMs: t1 - t0, profile };
}

function summarizeHotspots(profile, topN = 5) {
  if (!profile || !Array.isArray(profile.nodes)) {
    return [];
  }
  const counts = new Map();
  let totalHits = 0;
  for (const node of profile.nodes) {
    const hits = node.hitCount || 0;
    if (hits <= 0) continue;
    const cf = node.callFrame || {};
    const url = cf.url || "";
    if (!url || url.startsWith("node:")) continue;
    totalHits += hits;
    const fname = cf.functionName || "(anonymous)";
    const base = path.basename(url);
    const key = `${fname} (${base}:${(cf.lineNumber || 0) + 1})`;
    counts.set(key, (counts.get(key) || 0) + hits);
  }
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, topN)
    .map(([name, hits]) => ({
      name,
      hits,
      pct: totalHits > 0 ? ((hits / totalHits) * 100).toFixed(1) : "0.0"
    }));
}

function profileProject(modulePath, label) {
  console.log("\n=======================================================");
  console.log(`  ДИНАМИЧЕСКИЙ АНАЛИЗ: ${label} (${modulePath})`);
  console.log("=======================================================");

  const runner = require(modulePath);
  const { result, memBefore, memAfter, elapsedMs, profile } = runWithCpuProfiler(() => runner.runWorkload(1200));
  const v8Heap = v8.getHeapStatistics();

  const heapDiffMB = (memAfter.heapUsed - memBefore.heapUsed) / (1024 * 1024);
  const totalHeapMB = memAfter.heapUsed / (1024 * 1024);
  const extDiffMB = (memAfter.external - memBefore.external) / (1024 * 1024);
  const rssDiffMB = (memAfter.rss - memBefore.rss) / (1024 * 1024);
  const hotspots = summarizeHotspots(profile, 5);

  console.log("\n[1] Результат выполнения сценария:");
  console.log(`    - Обработано задач: ${result.totalTasks}`);
  console.log(`    - В расписании: ${result.scheduledCount}`);
  if (result.runtimeErrorTriggered !== undefined) {
    console.log(`    - Runtime Error Triggered (D-JS-2): ${result.runtimeErrorTriggered}`);
  }
  if (result.runtimeErrorDetail) {
    console.log(`    - Сбой: ${result.runtimeErrorDetail}`);
  }

  console.log("\n[2] Метрики памяти V8 Heap & External (process.memoryUsage + v8):");
  console.log(`    - Память кучи До:      ${(memBefore.heapUsed / (1024 * 1024)).toFixed(2)} MB`);
  console.log(`    - Память кучи После:   ${totalHeapMB.toFixed(2)} MB (Лимит V8: ${(v8Heap.heap_size_limit / (1024 * 1024)).toFixed(0)} MB)`);
  console.log(`    - Внешняя память (Buffers): +${extDiffMB.toFixed(2)} MB (Всего: ${(memAfter.external / (1024 * 1024)).toFixed(2)} MB)`);
  console.log(`    - RSS память процесса: ${(memAfter.rss / (1024 * 1024)).toFixed(2)} MB (Рост: +${rssDiffMB.toFixed(2)} MB)`);

  console.log("\n[3] Профиль CPU (perf_hooks + V8 Inspector CPU Profiler):");
  console.log(`    - Время прогона:       ${elapsedMs.toFixed(2)} ms (${(elapsedMs / 1000).toFixed(4)} s)`);
  if (hotspots.length > 0) {
    console.log("    - Топ горячих точек (V8 CPU samples):");
    for (const hs of hotspots) {
      console.log(`      * ${hs.name}: ${hs.hits} samples (${hs.pct}%)`);
    }
  }

  return {
    label,
    heapUsedMB: totalHeapMB,
    heapGrowthMB: heapDiffMB,
    extTotalMB: memAfter.external / (1024 * 1024),
    extGrowthMB: extDiffMB,
    rssMB: memAfter.rss / (1024 * 1024),
    rssDiffMB,
    executionTimeMs: elapsedMs
  };
}

console.log(`Запуск динамического анализа сервисов Node.js (${process.version})...`);
const cleanRes = profileProject("./project_js/app.js", "Чистая версия (Clean)");
const modRes = profileProject("./project_js_dynamic/app.js", "Версия с runtime-дефектами (Dynamic)");

console.log("\n=======================================================");
console.log("  СРАВНИТЕЛЬНЫЙ АНАЛИЗ ДИНАМИЧЕСКИХ МЕТРИК NODE.JS");
console.log("=======================================================");
console.log("Потребление памяти процесса (RSS & External Memory Leak):");
console.log(`  - Чистая версия: RSS ${cleanRes.rssMB.toFixed(2)} MB, External +${cleanRes.extGrowthMB.toFixed(2)} MB`);
console.log(`  - С дефектами:   RSS ${modRes.rssMB.toFixed(2)} MB, External +${modRes.extGrowthMB.toFixed(2)} MB (Утечка буферов в куче!)`);
console.log("Время выполнения сценария (Latency):");
console.log(`  - Чистая версия: ${cleanRes.executionTimeMs.toFixed(2)} ms`);
console.log(`  - С дефектами:   ${modRes.executionTimeMs.toFixed(2)} ms (Замедление в ${(modRes.executionTimeMs / cleanRes.executionTimeMs).toFixed(1)} раз!)`);
