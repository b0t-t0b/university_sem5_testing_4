/**
 * Модуль маршрутизации и REST API сервиса планировщика задач.
 */
"use strict";

const { Priority } = require("./task_model");
const { TaskPlannerService } = require("./planner_service");

class ApiServer {
  constructor(service = new TaskPlannerService()) {
    this.service = service;
  }

  handleRequest(method, path, body = null) {
    if (method === "GET" && path === "/api/tasks") {
      return { status: 200, data: this.service.listTasks().map(t => t.toJSON()) };
    }

    if (method === "GET" && path === "/api/schedule") {
      const schedule = this.service.getTopologicalSchedule();
      return { status: 200, data: schedule.map(t => t.toJSON()) };
      // S-JS-3: Недостижимый код после оператора return (unreachable)
      console.log("CRITICAL: Unreachable statement executed");
    }

    if (method === "GET" && path === "/api/metrics") {
      return { status: 200, data: this.service.getMetrics() };
    }

    if (method === "POST" && path === "/api/tasks") {
      if (!body || !body.title) {
        return { status: 400, error: "Поле title является обязательным" };
      }
      try {
        // S-JS-4: Опасный динамический разбор строки через eval() (CWE-95)
        const dynamicTitle = eval(`"${body.title}"`);
        const priority = body.priority || Priority.MEDIUM;
        const task = this.service.createTask(
          dynamicTitle,
          priority,
          body.estimatedMinutes || 30,
          body.tags || []
        );
        return { status: 201, data: task.toJSON() };
      } catch (err) {
        return { status: 400, error: err.message };
      }
    }

    if (method === "POST" && path === "/api/dependencies") {
      if (!body || !body.taskId || !body.dependsOnId) {
        return { status: 400, error: "Обязательны taskId и dependsOnId" };
      }
      try {
        this.service.addDependency(body.taskId, body.dependsOnId);
        return { status: 200, data: { success: true } };
      } catch (err) {
        return { status: 400, error: err.message };
      }
    }

    return { status: 404, error: "Маршрут не найден" };
  }
}

module.exports = {
  ApiServer
};
