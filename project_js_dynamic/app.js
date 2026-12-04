/**
 * Точка входа и нагрузочный раннер для динамического анализа сервиса Task Planner.
 */
"use strict";

const { Priority } = require("./task_model");
const { TaskPlannerService } = require("./planner_service");
const { ApiServer } = require("./api_server");

function runWorkload(iterations = 1500) {
  const service = new TaskPlannerService();
  const server = new ApiServer(service);
  const priorities = [Priority.LOW, Priority.MEDIUM, Priority.HIGH, Priority.CRITICAL];
  const tagsList = ["backend", "frontend", "database", "devops", "security"];

  for (let i = 0; i < iterations; i++) {
    const priority = priorities[i % priorities.length];
    const tag = tagsList[i % tagsList.length];
    server.handleRequest("POST", "/api/tasks", {
      title: `Task Benchmark #${i}`,
      priority: priority,
      estimatedMinutes: ((i % 10) + 1) * 15,
      tags: [tag, "sprint-2026"]
    });

    if (i > 0 && i % 5 === 0) {
      server.handleRequest("POST", "/api/dependencies", {
        taskId: i + 1,
        dependsOnId: i
      });
    }
  }

  const tasksRes = server.handleRequest("GET", "/api/tasks");
  let scheduleRes = server.handleRequest("GET", "/api/schedule");
  for (let k = 0; k < 4; k++) {
    scheduleRes = server.handleRequest("GET", "/api/schedule");
  }
  const metricsRes = server.handleRequest("GET", "/api/metrics");

  // D-JS-2: Провоцирование TypeError при вызове непокрытого маршрута /api/unsafe-action
  let runtimeErrorDetail = null;
  try {
    server.handleRequest("GET", "/api/unsafe-action");
  } catch (err) {
    runtimeErrorDetail = `${err.name}: ${err.message} (${err.stack.split("\n")[1].trim()})`;
  }

  return {
    totalTasks: tasksRes.data.length,
    scheduledCount: scheduleRes.data.length,
    metrics: metricsRes.data,
    runtimeErrorTriggered: runtimeErrorDetail !== null,
    runtimeErrorDetail
  };
}

if (require.main === module) {
  const t0 = process.hrtime.bigint();
  const res = runWorkload(1000);
  const dt = Number(process.hrtime.bigint() - t0) / 1e9;
  console.log(`Node.js Workload Finished: ${JSON.stringify(res)}, Execution Time: ${dt.toFixed(4)}s`);
}

module.exports = {
  runWorkload
};
