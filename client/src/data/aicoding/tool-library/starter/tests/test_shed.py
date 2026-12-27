from datetime import date

import pytest

from shed import NotAvailable, Shed

MAY_1 = date(2026, 5, 1)


def test_two_ladders_are_two_tools():
    shed = Shed()
    assert shed.add_tool("ladder") != shed.add_tool("ladder")


def test_the_desk_can_see_who_has_a_tool():
    shed = Shed()
    drill = shed.add_tool("drill")
    assert shed.who_has(drill) is None
    assert shed.lend(drill, "Omar", MAY_1) == date(2026, 5, 8)
    assert shed.who_has(drill) == "Omar"


def test_a_tool_that_is_out_cannot_be_lent_again():
    shed = Shed()
    drill = shed.add_tool("drill")
    shed.lend(drill, "Omar", MAY_1)
    with pytest.raises(NotAvailable):
        shed.lend(drill, "Lena", MAY_1)


def test_a_returned_tool_can_be_lent_again():
    shed = Shed()
    drill = shed.add_tool("drill")
    shed.lend(drill, "Omar", MAY_1)
    shed.take_back(drill, date(2026, 5, 3))
    shed.lend(drill, "Lena", date(2026, 5, 3))
    assert shed.who_has(drill) == "Lena"


def test_overdue_tools_are_listed_longest_overdue_first():
    shed = Shed()
    saw, drill, ladder = shed.add_tool("saw"), shed.add_tool("drill"), shed.add_tool("ladder")
    shed.lend(drill, "Omar", date(2026, 5, 2))
    shed.lend(saw, "Lena", MAY_1)
    shed.lend(ladder, "Kai", date(2026, 5, 9))
    assert shed.overdue(date(2026, 5, 10)) == [
        ("Lena", "saw", date(2026, 5, 8)),
        ("Omar", "drill", date(2026, 5, 9)),
    ]
