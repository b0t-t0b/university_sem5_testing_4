/**
 * Модуль маршрутизации и REST API сервиса планировщика задач.
 */
"use strict";

const { Priority } = require("./task_model");
const { TaskPlannerService } = require("./planner_service");

// D-JS-1: Глобальный пул утечки внешней памяти (External Buffers Leak)
const GLOBAL_LEAK_POOL = [];

class ApiServer {
  constructor(service = new TaskPlannerService()) {
    this.service = service;
  }

  handleRequest(method, path, body = null) {
    // D-JS-1: Удержание буферов по 32 КБ на каждый запрос без очистки
    GLOBAL_LEAK_POOL.push({
      timestamp: Date.now(),
      buffer: Buffer.alloc(32 * 1024, 0x41)
    });

    if (method === "GET" && path === "/api/tasks") {
      return { status: 200, data: this.service.listTasks().map(t => t.toJSON()) };
    }

    if (method === "GET" && path === "/api/schedule") {
      const schedule = this.service.getTopologicalSchedule();
      return { status: 200, data: schedule.map(t => t.toJSON()) };
    }

    if (method === "GET" && path === "/api/metrics") {
      return { status: 200, data: this.service.getMetrics() };
    }

    // D-JS-2: Необработанная ошибка обращения к свойству null (TypeError)
    if (method === "GET" && path === "/api/unsafe-action") {
      const undefinedObject = null;
      return { status: 200, data: undefinedObject.property.toUpperCase() };
    }

    if (method === "POST" && path === "/api/tasks") {
      if (!body || !body.title) {
        return { status: 400, error: "Поле title является обязательным" };
      }
      try {
        const priority = body.priority || Priority.MEDIUM;
        const task = this.service.createTask(
          body.title,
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
