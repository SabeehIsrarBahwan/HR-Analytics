"""Employee reporting hierarchy (org tree) for the "Select Hierarchy" filter.

The tree is derived from the governed fact table so it stays consistent with the
dashboard: CEO → one leader per business unit → one lead per team. Each node
carries a `scope` ({business_unit?, team?}) — selecting a node in the UI applies
that scope as the dashboard filter, reusing the same governed aggregation.

RBAC: Executive/HR get the whole tree; a Manager gets only their own business
unit's branch (rooted at their BU); employees don't get the selector at all.
"""
from .queries import aggregate, teams
from ..auth.governance import Permissions
from ..tools import hrms

# The CEO node is the executive persona, so the tree is consistent with the
# persona/role selector.
_CEO_NAME = "Nadia Fischer"

# Generic, invented leader names for nodes that don't map to a known persona.
# IMPORTANT: purely fictional placeholders — must not match any real person or
# any persona in employees.json, otherwise a persona could appear at the wrong
# level in the tree (there's a runtime guard that strips persona names too).
_NAMES = [
    "Aria Bennett", "Marcus Reed", "Lena Vogel", "Tobias Frank", "Amara Okonkwo",
    "Sophie Laurent", "Nathan Cole", "Ingrid Halvorsen", "Mateo Rossi", "Yara Haddad",
    "Oliver Grant", "Freya Lindqvist", "Hassan Ali", "Camila Duarte", "Jonas Weber",
    "Mei Lin", "Gabriel Santos", "Anjali Deshpande", "Lucas Meyer", "Sofia Bianchi",
    "Omar Farouk", "Yuki Tanaka", "Marta Kowalski", "Neil Patterson", "Grace Okafor",
    "Diego Fernandez", "Hannah Schmidt", "Chloe Dubois", "Samuel Adeyemi", "Ling Zhao",
    "Viktor Petrov", "Aisha Rahman", "Naomi Bello", "Arjun Malhotra", "Elena Costa",
    "Georg Bauer",
]


def _grouped() -> dict[str, list[dict]]:
    groups: dict[str, list[dict]] = {}
    for t in teams():
        groups.setdefault(t["business_unit"], []).append(t)
    return groups


def _bu_managers() -> dict[str, str]:
    """Map business_unit -> the name of the manager persona who leads it, so the
    tree matches the persona selector (e.g. Daniel Okoye heads Clinical
    Development in both)."""
    out: dict[str, str] = {}
    try:
        for e in hrms.list_employees():
            if e.get("role") == "manager" and e.get("business_unit"):
                out[e["business_unit"]] = e["name"]
    except Exception:
        pass
    return out


# Guard against accidental reuse: strip any persona name from the generic pool.
def _persona_names() -> set[str]:
    try:
        return {e["name"] for e in hrms.list_employees()}
    except Exception:
        return set()


def build_tree(perms: Permissions) -> dict | None:
    """Return the org tree the caller may see, or None if they can't use it."""
    if not perms.can_use_hierarchy:
        return None

    groups = _grouped()
    bu_managers = _bu_managers()
    # Generic names, with any real persona name removed so nothing collides with
    # the persona/role selector.
    reserved = _persona_names()
    pool = [n for n in _NAMES if n not in reserved]
    counter = {"i": 0}

    def next_name() -> str:
        name = pool[counter["i"] % len(pool)] if pool else "TBD"
        counter["i"] += 1
        return name

    def bu_node(bu: str, rows: list[dict]) -> dict:
        team_nodes = [
            {
                "id": f"team:{t['team']}",
                "name": next_name(),
                "title": f"Team Lead · {t['team']}",
                "scope": {"business_unit": bu, "team": t["team"]},
                "headcount": t["headcount"],
                "children": [],
            }
            for t in rows
        ]
        # A business unit led by a known manager persona uses that persona's name
        # so the tree is consistent with the persona/role selector.
        return {
            "id": f"bu:{bu}",
            "name": bu_managers.get(bu) or next_name(),
            "title": f"Head · {bu}",
            "scope": {"business_unit": bu},
            "headcount": aggregate(rows)["headcount"],
            "children": team_nodes,
        }

    # Manager: rooted at their own business unit branch only.
    if perms.scope_business_unit:
        rows = groups.get(perms.scope_business_unit, [])
        return bu_node(perms.scope_business_unit, rows)

    # Executive / HR: full organization, rooted at the CEO (executive persona).
    bu_nodes = [bu_node(bu, rows) for bu, rows in groups.items()]
    return {
        "id": "org:root",
        "name": _CEO_NAME,
        "title": "Chief Executive Officer",
        "scope": {},
        "headcount": aggregate(teams())["headcount"],
        "children": bu_nodes,
    }
