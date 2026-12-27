from dataclasses import dataclass, field
from datetime import date, timedelta

LOAN = timedelta(days=7)
KEPT_FOR = timedelta(days=2)


class NotAvailable(Exception):
    pass


@dataclass
class Tool:
    name: str
    member: str | None = None
    due: date | None = None
    back_since: date | None = None
    waiting: list[str] = field(default_factory=list)


class Shed:
    def __init__(self):
        self.tools = {}  # tool id -> Tool

    def add_tool(self, name):
        """Add a tool and return its id. Two ladders are two tools."""
        tool_id = len(self.tools) + 1
        self.tools[tool_id] = Tool(name)
        return tool_id

    def lend(self, tool_id, member, today):
        """Lend a tool for a week and return the date it is due back."""
        tool = self.tools[tool_id]
        if tool.member:
            raise NotAvailable(f"{tool.member} has the {tool.name}")
        self._skip_missed_turns(tool, today)
        if tool.waiting and tool.waiting[0] != member:
            raise NotAvailable(f"The {tool.name} is kept for {tool.waiting[0]}")
        if tool.waiting:
            tool.waiting.pop(0)
        tool.member, tool.due = member, today + LOAN
        return tool.due

    def take_back(self, tool_id, today):
        tool = self.tools[tool_id]
        tool.member, tool.due, tool.back_since = None, None, today

    def who_has(self, tool_id):
        """The member who has the tool, or None if it is in the shed."""
        return self.tools[tool_id].member

    def overdue(self, today):
        """(member, tool name, due date) for every late tool, longest overdue first."""
        late = [(t.member, t.name, t.due) for t in self.tools.values() if t.due and t.due < today]
        return sorted(late, key=lambda loan: loan[2])

    def wait_for(self, tool_id, member):
        """Join the line for a tool. Asking twice keeps the first place."""
        waiting = self.tools[tool_id].waiting
        if member not in waiting:
            waiting.append(member)

    def _skip_missed_turns(self, tool, today):
        # Turns follow each other: the second person's days start when the first's end.
        while tool.waiting and tool.back_since and today - tool.back_since > KEPT_FOR:
            tool.waiting.pop(0)
            tool.back_since += KEPT_FOR
