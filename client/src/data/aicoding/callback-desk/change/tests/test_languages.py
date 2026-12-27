from datetime import datetime, timedelta

from desk import Desk

NINE = datetime(2026, 5, 4, 9, 0)
MINUTE = timedelta(minutes=1)


def busy_desk():
    desk = Desk()
    desk.ask("555-0101", "Ana", NINE, language="es")
    desk.ask("555-0102", "Bo", NINE + MINUTE)
    desk.ask("555-0103", "Chidi", NINE + 2 * MINUTE, language="fr")
    return desk


def test_an_agent_only_gets_callers_they_can_talk_to():
    desk = busy_desk()
    assert desk.next_call(NINE + 5 * MINUTE).name == "Bo"
    assert desk.next_call(NINE + 5 * MINUTE) is None


def test_an_agent_with_two_languages_still_takes_the_longest_wait():
    desk = busy_desk()
    assert desk.next_call(NINE + 5 * MINUTE, languages=("en", "es")).name == "Ana"


def test_a_missed_call_keeps_its_language():
    desk = busy_desk()
    call = desk.next_call(NINE, languages=("es",))
    desk.finish(call, answered=False, now=NINE)
    later = NINE + 20 * MINUTE
    assert desk.next_call(later, languages=("fr",)).name == "Chidi"
    assert desk.next_call(later, languages=("es",)).name == "Ana"


def test_the_manager_can_see_who_nobody_on_shift_can_help():
    desk = busy_desk()
    assert [c.name for c in desk.stranded(languages=("en", "es"))] == ["Chidi"]
