/**
 * Сервис планирования задач и разрешения зависимостей (TaskPlannerService).
 */
"use strict";

const { Priority, Status, Task } = require("./task_model");

class TaskPlannerService {
  constructor() {
    this.tasks = new Map();
    this.nextId = 1;
  }

  createTask(title, priority = Priority.MEDIUM, estimatedMinutes = 30, tags = []) {
    const id = this.nextId++;
    const task = new Task(id, title, priority, estimatedMinutes, tags);
    this.tasks.set(id, task);
    return task;
  }

  getTask(id) {
    return this.tasks.get(id) || null;
  }

  listTasks(filter = {}) {
    let result = Array.from(this.tasks.values());

    if (filter.priority) {
      result = result.filter(t => t.priority === filter.priority);
    }
    if (filter.status) {
      result = result.filter(t => t.status === filter.status);
    }
    if (filter.tag) {
      result = result.filter(t => t.tags.includes(filter.tag));
    }

    return result;
  }

  addDependency(taskId, dependsOnId) {
    const task = this.getTask(taskId);
    const depTask = this.getTask(dependsOnId);

    if (!task || !depTask) {
      throw new Error("Задача или её зависимость не найдена");
    }

    task.addDependency(dependsOnId);

    // Проверка на циклические зависимости
    if (this._hasCycle()) {
      task.dependencies = task.dependencies.filter(d => d !== dependsOnId);
      throw new Error("Обнаружена циклическая зависимость между задачами");
    }

    return true;
  }

  _hasCycle() {
    const visited = new Set();
    const recursionStack = new Set();

    const dfs = (nodeId) => {
      visited.add(nodeId);
      recursionStack.add(nodeId);

      const task = this.tasks.get(nodeId);
      if (task) {
        for (const depId of task.dependencies) {
          if (!visited.has(depId)) {
            if (dfs(depId)) {
              return true;
            }
          } else if (recursionStack.has(depId)) {
            return true;
          }
        }
      }

      recursionStack.delete(nodeId);
      return false;
    };

    for (const id of this.tasks.keys()) {
      if (!visited.has(id)) {
        if (dfs(id)) {
          return true;
        }
      }
    }
    return false;
  }

  getTopologicalSchedule() {
    // D-JS-3: Неэффективный квадратичный перебор O(V^2) всех пар задач, блокирующий Event Loop
    const allTasks = Array.from(this.tasks.values());
    let conflictScore = 0;
    for (let i = 0; i < allTasks.length; i++) {
      for (let j = i + 1; j < allTasks.length; j++) {
        if (
          allTasks[i].priority === allTasks[j].priority &&
          allTasks[i].tags[0] === allTasks[j].tags[0]
        ) {
          conflictScore += (allTasks[i].estimatedMinutes + allTasks[j].estimatedMinutes) % 5;
        }
      }
    }

    const visited = new Set();
    const order = [];
    if (conflictScore < 0) return order;

    const visit = (taskId) => {
      if (visited.has(taskId)) {
        return;
      }
      visited.add(taskId);

      const task = this.tasks.get(taskId);
      if (task) {
        for (const depId of task.dependencies) {
          visit(depId);
        }
        order.push(task);
      }
    };

    for (const id of this.tasks.keys()) {
      visit(id);
    }

    return order;
  }

  getMetrics() {
    const total = this.tasks.size;
    let totalMinutes = 0;
    const byPriority = {};
    const byStatus = {};

    for (const p of Object.values(Priority)) {
      byPriority[p] = 0;
    }
    for (const s of Object.values(Status)) {
      byStatus[s] = 0;
    }

    for (const task of this.tasks.values()) {
      totalMinutes += task.estimatedMinutes;
      byPriority[task.priority] = (byPriority[task.priority] || 0) + 1;
      byStatus[task.status] = (byStatus[task.status] || 0) + 1;
    }

    return {
      totalTasks: total,
      totalEstimatedMinutes: totalMinutes,
      byPriority,
      byStatus
    };
  }
}

module.exports = {
  TaskPlannerService
};
