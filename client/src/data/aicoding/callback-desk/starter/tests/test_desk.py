from datetime import datetime, timedelta

from desk import Desk

NINE = datetime(2026, 5, 4, 9, 0)
MINUTE = timedelta(minutes=1)


def names_in_order(desk, now, count):
    calls = [desk.next_call(now) for _ in range(count)]
    return [call and call.name for call in calls]


def test_nobody_waiting_means_no_call():
    assert Desk().next_call(NINE) is None


def test_the_person_who_waited_longest_is_called_first():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE)
    desk.ask("555-0102", "Bo", NINE + MINUTE)
    assert names_in_order(desk, NINE + 5 * MINUTE, 3) == ["Ana", "Bo", None]


def test_asking_twice_keeps_the_first_place():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE)
    desk.ask("555-0102", "Bo", NINE + MINUTE)
    desk.ask("555-0101", "Ana", NINE + 2 * MINUTE)
    assert names_in_order(desk, NINE + 5 * MINUTE, 3) == ["Ana", "Bo", None]


def test_no_answer_is_tried_again_after_15_minutes():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE)
    desk.finish(desk.next_call(NINE), answered=False, now=NINE)
    assert desk.next_call(NINE + 14 * MINUTE) is None
    assert desk.next_call(NINE + 15 * MINUTE).name == "Ana"


def test_the_desk_gives_up_after_3_tries():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE)
    for hour in range(3):
        now = NINE + timedelta(hours=hour)
        desk.finish(desk.next_call(now), answered=False, now=now)
    assert desk.next_call(NINE + timedelta(hours=9)) is None


def test_someone_who_was_helped_can_ask_again_later():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE)
    desk.finish(desk.next_call(NINE), answered=True, now=NINE)
    assert desk.next_call(NINE + timedelta(hours=1)) is None
    desk.ask("555-0101", "Ana", NINE + timedelta(hours=2))
    assert desk.next_call(NINE + timedelta(hours=2)).name == "Ana"
