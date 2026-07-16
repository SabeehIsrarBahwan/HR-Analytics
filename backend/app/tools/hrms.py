"""Mock HRMS — a JSON file standing in for a real HR system-of-record.

All reads/writes go through this module so the rest of the app never touches
the file directly.
"""
import json
import os
import threading

HRMS_PATH = os.environ.get(
    "HRMS_PATH", os.path.join(os.path.dirname(__file__), "..", "..", "data", "hrms", "employees.json")
)

_lock = threading.Lock()
_data: dict | None = None


def _load() -> dict:
    global _data
    if _data is None:
        with open(HRMS_PATH, "r", encoding="utf-8") as f:
            _data = json.load(f)
    return _data


def _find(employee_id: str) -> dict | None:
    for emp in _load()["employees"]:
        if emp["employee_id"] == employee_id:
            return emp
    return None


class EmployeeNotFoundError(Exception):
    pass


class InsufficientLeaveBalanceError(Exception):
    pass


def list_employees() -> list[dict]:
    return list(_load()["employees"])


def get_employee(employee_id: str) -> dict:
    emp = _find(employee_id)
    if emp is None:
        raise EmployeeNotFoundError(f"No employee record for {employee_id}")
    return emp


def get_leave_balance(employee_id: str) -> dict:
    return dict(get_employee(employee_id)["leave_balance"])


def get_leave_history(employee_id: str) -> list[dict]:
    return list(get_employee(employee_id)["leave_history"])


def _business_days(start_date: str, end_date: str) -> int:
    from datetime import date

    start = date.fromisoformat(start_date)
    end = date.fromisoformat(end_date)
    if end < start:
        raise ValueError("end_date must not be before start_date")
    days = 0
    current = start
    while current <= end:
        if current.weekday() < 5:  # Mon-Fri
            days += 1
        current = current.fromordinal(current.toordinal() + 1)
    return max(days, 1)


def apply_leave(employee_id: str, leave_type: str, start_date: str, end_date: str, reason: str) -> dict:
    with _lock:
        emp = get_employee(employee_id)
        if leave_type not in emp["leave_balance"]:
            raise ValueError(f"Unknown leave_type '{leave_type}'. Valid types: {list(emp['leave_balance'])}")

        num_days = _business_days(start_date, end_date)
        available = emp["leave_balance"][leave_type]
        if num_days > available:
            raise InsufficientLeaveBalanceError(
                f"Requested {num_days} day(s) of {leave_type} leave but only {available} available."
            )

        emp["leave_balance"][leave_type] = available - num_days
        entry = {
            "id": f"L-{len(emp['leave_history']) + 9100}",
            "type": leave_type,
            "start_date": start_date,
            "end_date": end_date,
            "status": "approved",
            "reason": reason,
        }
        emp["leave_history"].append(entry)
        return entry
