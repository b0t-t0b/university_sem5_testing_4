# Практическая работа №4 — Анализаторы кода (статический и динамический анализ ПО)

Учебный репозиторий для демонстрации статического и динамического анализа на двух многомодульных проектах:
1. **Python (`project_python*`)** — модуль «Календарь событий» (на основе ПР №3, вариант 29).
2. **JavaScript / Node.js (`project_js*`)** — сервис «Менеджер задач» (Task Planner API).

## Структура репозитория

- `project_python/` — чистая базовая версия (Python)
- `project_python_static/` — версия с 5 намеренными статическими дефектами (`S-PY-1`..`S-PY-5`)
- `project_python_dynamic/` — версия с 3 runtime-дефектами (`D-PY-1`..`D-PY-3`: утечка памяти, `ZeroDivisionError`, деградация CPU `O(n·N)`)
- `project_js/` — чистая базовая версия (Node.js)
- `project_js_static/` — версия с 5 намеренными статическими дефектами (`S-JS-1`..`S-JS-5`)
- `project_js_dynamic/` — версия с 3 runtime-дефектами (`D-JS-1`..`D-JS-3`: утечка `Buffer`, `TypeError`, деградация CPU `O(V²)`)
- `profile_python.py` — сравнительное динамическое профилирование Python (`tracemalloc` + `cProfile`)
- `profile_node.js` — сравнительное динамическое профилирование Node.js (`process.memoryUsage` + `perf_hooks` + `V8 Inspector CPU Profiler`)
- `run_all_analysis.py` — пакетный запуск всех статических и динамических проверок
- `requirements.txt` — зависимости для статических анализаторов Python

## Быстрый старт

### 1. Установка анализаторов
```bash
# Python-анализаторы
pip install -r requirements.txt

# JavaScript-анализаторы (глобально)
npm install -g eslint jshint @biomejs/biome
```
> Приложения не используют сторонних библиотек — достаточно стандартных `Python 3.10+` и `Node.js 18+`.

### 2. Запуск приложений
```bash
# Python: прогон нагрузочного сценария «Календарь событий»
python -B -c "from project_python.app import run_workload; print(run_workload(100))"

# Node.js: прогон сервиса «Менеджер задач»
node project_js/app.js
```

### 3. Статический анализ (чистая версия vs версия с дефектами)

**Python (4 анализатора):**
```bash
python -m pylint project_python
python -m pylint project_python_static

python -m bandit -r project_python
python -m bandit -r project_python_static

python -m flake8 --max-line-length=120 project_python
python -m flake8 --max-line-length=120 project_python_static

python -m mypy --explicit-package-bases project_python
python -m mypy --explicit-package-bases project_python_static
```

**JavaScript (3 анализатора):**
```bash
eslint project_js
eslint project_js_static

jshint project_js
jshint project_js_static

biome lint --max-diagnostics=50 project_js
biome lint --max-diagnostics=50 project_js_static
```

### 4. Динамический анализ (профилирование памяти и CPU)
```bash
python -B profile_python.py
node profile_node.js
```

### 5. Запуск всех проверок одной командой
```bash
python run_all_analysis.py
```
