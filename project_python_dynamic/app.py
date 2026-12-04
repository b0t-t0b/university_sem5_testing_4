"""
Нагрузочный драйвер для динамического анализа сервиса Календаря Событий (3 дефекта D-PY).
"""
from typing import Dict, Any, List
import os
import time
import traceback
from project_python_dynamic.service import CalendarService


def run_workload(iterations: int = 1500) -> Dict[str, Any]:
    """Выполняет пакетную нагрузку на сервис календаря."""
    service = CalendarService()
    categories = ["meeting", "work", "study", "personal", "reminder"]

    for i in range(iterations):
        cat = categories[i % len(categories)]
        day = (i % 28) + 1
        date_str = f"2026-11-{day:02d}"
        hour = (i % 12) + 8
        payload = {
            "title": f"Event Benchmark #{i}",
            "event_date": date_str,
            "start_time": f"{hour:02d}:00",
            "end_time": f"{hour:02d}:45",
            "description": f"Automated benchmark load event iteration {i}",
            "category": cat,
            "location": "Room 101"
        }
        res = service.schedule_event(payload)
        if not res.is_success:
            raise RuntimeError(f"Failed to create event: {res.error}")

    # Просмотр календаря и фильтрация (многократное обновление представления под нагрузкой)
    all_events = service.view_calendar()
    for _ in range(14):
        all_events = service.view_calendar()
    work_events = service.view_calendar(category="work")
    date_events = service.view_calendar(event_date="2026-11-15")
    range_events = service.view_calendar(start_date="2026-11-01", end_date="2026-11-20")

    all_data: List[Any] = all_events.data if isinstance(all_events.data, list) else []
    work_data: List[Any] = work_events.data if isinstance(work_events.data, list) else []
    date_data: List[Any] = date_events.data if isinstance(date_events.data, list) else []
    range_data: List[Any] = range_events.data if isinstance(range_events.data, list) else []

    # D-PY-2: Провоцирование необработанного ZeroDivisionError при крайнем значении slot_minutes=0
    runtime_error_info = None
    try:
        service.calculate_slot_efficiency(slot_minutes=0, occupied_minutes=45)
    except ZeroDivisionError as exc:
        tb_frame = traceback.extract_tb(exc.__traceback__)[-1]
        runtime_error_info = (
            f"{type(exc).__name__}: {exc} "
            f"(at {os.path.basename(tb_frame.filename)}:{tb_frame.lineno} in {tb_frame.name})"
        )

    return {
        "total": len(all_data),
        "work_events": len(work_data),
        "date_events": len(date_data),
        "range_events": len(range_data),
        "runtime_error_triggered": runtime_error_info is not None,
        "runtime_error_detail": runtime_error_info,
    }


if __name__ == "__main__":
    t0 = time.perf_counter()
    metrics = run_workload(1000)
    dt = time.perf_counter() - t0
    print(f"Python Workload Finished: {metrics}, Execution Time: {dt:.4f}s")
