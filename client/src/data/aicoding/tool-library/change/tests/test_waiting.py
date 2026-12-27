from datetime import date

import pytest

from shed import NotAvailable, Shed


def shed_with_a_queue():
    shed = Shed()
    drill = shed.add_tool("drill")
    shed.lend(drill, "Omar", date(2026, 5, 1))
    shed.wait_for(drill, "Lena")
    shed.wait_for(drill, "Kai")
    return shed, drill


def test_a_returned_tool_is_kept_for_the_first_in_line():
    shed, drill = shed_with_a_queue()
    shed.take_back(drill, date(2026, 5, 4))
    with pytest.raises(NotAvailable):
        shed.lend(drill, "Kai", date(2026, 5, 4))
    shed.lend(drill, "Lena", date(2026, 5, 4))
    assert shed.who_has(drill) == "Lena"


def test_after_two_days_it_is_the_next_persons_turn():
    shed, drill = shed_with_a_queue()
    shed.take_back(drill, date(2026, 5, 4))
    with pytest.raises(NotAvailable):
        shed.lend(drill, "Kai", date(2026, 5, 6))
    shed.lend(drill, "Kai", date(2026, 5, 7))
    assert shed.who_has(drill) == "Kai"


def test_when_nobody_comes_anyone_can_borrow_it():
    shed, drill = shed_with_a_queue()
    shed.take_back(drill, date(2026, 5, 4))
    shed.lend(drill, "Ines", date(2026, 5, 10))
    assert shed.who_has(drill) == "Ines"


def test_waiting_twice_does_not_give_two_turns():
    shed, drill = shed_with_a_queue()
    shed.wait_for(drill, "Lena")
    shed.take_back(drill, date(2026, 5, 4))
    shed.lend(drill, "Lena", date(2026, 5, 4))
    shed.take_back(drill, date(2026, 5, 5))
    shed.lend(drill, "Kai", date(2026, 5, 5))
    assert shed.who_has(drill) == "Kai"
