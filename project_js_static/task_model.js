/**
 * Модель задачи и правила валидации для сервиса Task Planner.
 */
"use strict";

const fs = require("fs"); // S-JS-1: Неиспользуемый импорт модуля

const Priority = Object.freeze({
  LOW: "LOW",
  MEDIUM: "MEDIUM",
  HIGH: "HIGH",
  CRITICAL: "CRITICAL"
});

const Status = Object.freeze({
  TODO: "TODO",
  IN_PROGRESS: "IN_PROGRESS",
  DONE: "DONE",
  BLOCKED: "BLOCKED"
});

class Task {
  constructor(id, title, priority = Priority.MEDIUM, estimatedMinutes = 30, tags = []) {
    if (!id || typeof id !== "number") {
      throw new TypeError("ID задачи должен быть положительным числом");
    }
    if (!title || typeof title !== "string" || title.trim().length === 0) {
      throw new Error("Заголовок задачи не может быть пустым");
    }
    if (!Object.values(Priority).includes(priority)) {
      throw new Error(`Недопустимый приоритет задачи: ${priority}`);
    }

    this.id = id;
    this.title = title.trim();
    this.priority = priority;
    this.estimatedMinutes = Math.max(1, estimatedMinutes);
    this.tags = Array.isArray(tags) ? [...tags] : [];
    this.status = Status.TODO;
    this.dependencies = [];
    this.createdAt = new Date();
  }

  addDependency(taskId) {
    if (typeof taskId !== "number" || taskId === this.id) {
      throw new Error("Некорректный идентификатор зависимости");
    }
    if (!this.dependencies.includes(taskId)) {
      this.dependencies.push(taskId);
    }
  }

  // S-JS-1: Неиспользуемый параметр функции
  updateStatus(newStatus, unusedParam) {
    if (!Object.values(Status).includes(newStatus)) {
      throw new Error(`Недопустимый статус задачи: ${newStatus}`);
    }
    this.status = newStatus;
  }

  toJSON() {
    return {
      id: this.id,
      title: this.title,
      priority: this.priority,
      status: this.status,
      estimatedMinutes: this.estimatedMinutes,
      tags: this.tags,
      dependencies: this.dependencies,
      createdAt: this.createdAt.toISOString()
    };
  }
}

module.exports = {
  Priority,
  Status,
  Task
};
