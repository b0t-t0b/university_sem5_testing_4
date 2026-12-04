"""
Запускает все статические и динамические анализаторы ПР №4 на разделённых учебных проектах
и сохраняет чистые (verbatim) логи в work/pr4/logs/.
"""
import os
import sys
import subprocess

WORK_DIR = os.path.dirname(os.path.abspath(__file__))
LOGS_DIR = os.path.join(WORK_DIR, "logs")
os.makedirs(LOGS_DIR, exist_ok=True)


def run_and_save(cmd, log_name, cwd=WORK_DIR):
    print(f"Running: {' '.join(cmd)} (cwd={os.path.basename(cwd)})")
    res = subprocess.run(
        cmd,
        cwd=cwd,
        stdout=subprocess.PIPE,
        stderr=subprocess.STDOUT,
        text=True,
        encoding="utf-8",
        errors="replace",
        env={**os.environ, "PYTHONDONTWRITEBYTECODE": "1", "PYTHONIOENCODING": "utf-8"}
    )
    out_clean = (res.stdout or "").replace("\t", "    ")
    log_path = os.path.join(LOGS_DIR, log_name)
    with open(log_path, "w", encoding="utf-8") as f:
        f.write(out_clean)
    return res.returncode, out_clean


def main():
    py = sys.executable

    # Clean old logs
    for fn in os.listdir(LOGS_DIR):
        if fn.endswith(".log"):
            os.remove(os.path.join(LOGS_DIR, fn))

    # 1. Static Python (clean vs isolated project_python_static)
    run_and_save([py, "-m", "pylint", "project_python"], "pylint_python_clean.log")
    run_and_save([py, "-m", "pylint", "project_python_static"], "pylint_python_static.log")
    run_and_save([py, "-m", "flake8", "--max-line-length=120", "project_python"], "flake8_python_clean.log")
    run_and_save([py, "-m", "flake8", "--max-line-length=120", "project_python_static"], "flake8_python_static.log")
    run_and_save([py, "-m", "bandit", "-r", "project_python"], "bandit_python_clean.log")
    run_and_save([py, "-m", "bandit", "-r", "project_python_static"], "bandit_python_static.log")
    run_and_save([py, "-m", "mypy", "--no-incremental", "--explicit-package-bases", "project_python"], "mypy_python_clean.log")
    run_and_save([py, "-m", "mypy", "--no-incremental", "--explicit-package-bases", "project_python_static"], "mypy_python_static.log")

    # 2. Static JavaScript (ESLint + JSHint + Biome + npm audit on clean vs isolated project_js_static)
    run_and_save(["eslint.cmd", "project_js"], "eslint_js_clean.log")
    run_and_save(["eslint.cmd", "project_js_static"], "eslint_js_static.log")
    run_and_save(["jshint.cmd", "project_js"], "jshint_js_clean.log")
    run_and_save(["jshint.cmd", "project_js_static"], "jshint_js_static.log")
    run_and_save(["biome.cmd", "lint", "--max-diagnostics=50", "project_js"], "biome_js_clean.log")
    run_and_save(["biome.cmd", "lint", "--max-diagnostics=50", "project_js_static"], "biome_js_static.log")
    run_and_save(["npm.cmd", "audit"], "npm_audit_clean.log", cwd=os.path.join(WORK_DIR, "project_js"))

    # 3. Dynamic Python & Node.js (clean vs isolated *_dynamic)
    run_and_save([py, "-B", "profile_python.py"], "python_dynamic_full.log")
    run_and_save(["node", "profile_node.js"], "node_dynamic_full.log")

    print("\nВсе 17 логов успешно обновлены в:", LOGS_DIR)


if __name__ == "__main__":
    main()
