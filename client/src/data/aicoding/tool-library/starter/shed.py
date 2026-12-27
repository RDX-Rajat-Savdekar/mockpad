from datetime import timedelta

LOAN = timedelta(days=7)


class NotAvailable(Exception):
    pass


class Shed:
    def __init__(self):
        self.tools = {}  # tool id -> name

    def add_tool(self, name):
        """Add a tool and return its id. Two ladders are two tools."""
        tool_id = len(self.tools) + 1
        self.tools[tool_id] = name
        return tool_id

    def lend(self, tool_id, member, today):
        """Lend a tool for a week and return the date it is due back."""
        raise NotImplementedError

    def take_back(self, tool_id, today):
        raise NotImplementedError

    def who_has(self, tool_id):
        """The member who has the tool, or None if it is in the shed."""
        raise NotImplementedError

    def overdue(self, today):
        """(member, tool name, due date) for every late tool, longest overdue first."""
        raise NotImplementedError
