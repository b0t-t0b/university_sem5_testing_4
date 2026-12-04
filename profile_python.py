"""
Скрипт динамического анализа для проекта на Python.
Использует cProfile для анализа производительности CPU и tracemalloc для анализа памяти и детекции утечек.
"""
import sys
import os
import cProfile
import pstats
import io
import tracemalloc

# Добавляем пути
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))
sys.path.insert(0, os.path.abspath(os.path.dirname(__file__)))


def profile_project(module_name: str, label: str):
    print(f"\n=======================================================")
    print(f"  ДИНАМИЧЕСКИЙ АНАЛИЗ: {label} ({module_name})")
    print(f"=======================================================")

    if module_name == "project_python":
        from project_python.app import run_workload
    else:
        from project_python_dynamic.app import run_workload

    # 1. Анализ памяти с tracemalloc
    tracemalloc.start()
    snap_before = tracemalloc.take_snapshot()

    # 2. Профилирование CPU с cProfile
    profiler = cProfile.Profile()
    profiler.enable()

    workload_result = run_workload(1200)

    profiler.disable()
    snap_after = tracemalloc.take_snapshot()
    current_mem, peak_mem = tracemalloc.get_traced_memory()
    tracemalloc.stop()

    print(f"\n[1] Результат выполнения сценария:")
    err_detail = workload_result.pop("runtime_error_detail", None) if isinstance(workload_result, dict) else None
    print(f"    - Обработано данных: {workload_result}")
    if err_detail:
        print(f"    - Перехваченный runtime-сбой (D-PY-2): {err_detail}")
    print(f"    - Текущая выделенная память: {current_mem / 1024:.2f} KB ({current_mem / (1024*1024):.2f} MB)")
    print(f"    - Пиковое потребление памяти: {peak_mem / 1024:.2f} KB ({peak_mem / (1024*1024):.2f} MB)")

    # Сравнение снимков памяти (Топ 5 мест выделения)
    top_diff = snap_after.compare_to(snap_before, 'lineno')
    print(f"\n[2] Топ-5 источников роста памяти (tracemalloc):")
    for stat in top_diff[:5]:
        print(f"    * {stat}")

    # Анализ профиля CPU
    s = io.StringIO()
    ps = pstats.Stats(profiler, stream=s).sort_stats('cumulative')
    ps.print_stats(15)

    print(f"\n[3] Топ-15 функций по совокупному времени исполнения (cProfile CPU):")
    output_lines = s.getvalue().split("\n")
    for line in output_lines[:25]:
        if line.strip():
            print(f"    {line}")

    return {
        "label": label,
        "current_kb": current_mem / 1024,
        "peak_kb": peak_mem / 1024,
        "current_mb": current_mem / (1024 * 1024),
        "peak_mb": peak_mem / (1024 * 1024),
        "total_calls": ps.total_calls,
        "total_time": ps.total_tt
    }


if __name__ == "__main__":
    clean_res = profile_project("project_python", "Чистая версия (Clean)")
    mod_res = profile_project("project_python_dynamic", "Версия с runtime-дефектами (Dynamic)")

    print("\n=======================================================")
    print("  СРАВНИТЕЛЬНЫЙ АНАЛИЗ ДИНАМИЧЕСКИХ МЕТРИК PYTHON")
    print("=======================================================")
    print(f"Пиковая память (Peak Memory):")
    print(f"  - Чистая версия: {clean_res['peak_mb']:.3f} MB")
    print(f"  - С дефектами:   {mod_res['peak_mb']:.3f} MB (Увеличение в {mod_res['peak_mb']/clean_res['peak_mb']:.1f} раз!)")
    print(f"Общее время исполнения (Total CPU Time):")
    print(f"  - Чистая версия: {clean_res['total_time']:.4f} s")
    print(f"  - С дефектами:   {mod_res['total_time']:.4f} s (Замедление в {mod_res['total_time']/clean_res['total_time']:.1f} раз!)")
