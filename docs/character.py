import datetime, json, os, pathlib, sys

# Файл лежит рядом со скриптом, а не в текущей папке терминала.
DB = pathlib.Path(__file__).with_name("character.json")
RULES = {  # категория: (характеристика, XP за минуту, дневной лимит в минутах)
    "учеба": ("знания", 1.0, 120),
    "код": ("мастерство", 1.5, 240),
    "спорт": ("тело", 1.0, 60),
}
DONE_XP = 20  # бонус за --готово
DONE_LIMIT = 3  # не больше бонусов в день на категорию
DONE_MIN = 15  # бонус только за запись от 15 минут, иначе бонус назначается за 1 минуту
TITLES = ((5, "Новичок"), (15, "Ученик"), (30, "Практик"), (55, "Мастер"))
TOP_TITLE = "Легенда"
USAGE = 'использование: add <учеба|код|спорт> <минуты> ["заметка"] [--вчера] [--готово] | status | test'


def level(xp):
    n = 1
    while xp >= 50 * n * (n + 1):  # всего XP до уровня n+1: 100, 300, 600, 1000...
        n += 1
    return n


def title(levels_sum, titles=TITLES):
    for top, name in titles:
        if levels_sum <= top:
            return name
    return TOP_TITLE


def totals(log, rules=RULES):
    """Опыт по характеристикам, всегда заново из записей."""
    minutes, done = {}, {}
    for e in log:
        key = (e["date"], e["category"])
        minutes[key] = minutes.get(key, 0) + e["minutes"]
        if e.get("done") and e["minutes"] >= DONE_MIN:
            done[key] = done.get(key, 0) + 1
    xp = {stat: 0 for stat, _, _ in rules.values()}
    for (day, category), total in minutes.items():
        if category in rules:  # записи без правила остаются в файле
            stat, rate, limit = rules[category]
            bonus = min(done.get((day, category), 0), DONE_LIMIT) * DONE_XP
            xp[stat] += min(total, limit) * rate + bonus
    return xp


def rank(xp):
    total = sum(level(v) for v in xp.values())
    return total, title(total)


def load():
    if not DB.exists():
        return []
    return json.loads(DB.read_text(encoding="utf-8"))["log"]


def save(log):
    # Сначала временный файл, потом замена: сбой при записи не обрежет дневник.
    tmp = DB.with_suffix(".tmp")
    tmp.write_text(json.dumps({"log": log}, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, DB)


def add(category, minutes, note="", yesterday=False, done=False):
    category = category.lower().replace("ё", "е")
    if category not in RULES:
        raise ValueError(f"категория должна быть одной из: {', '.join(RULES)}")
    try:
        minutes = int(minutes)
    except ValueError:
        raise ValueError("минуты должны быть целым числом") from None
    if not 1 <= minutes <= 480:
        raise ValueError("минуты: от 1 до 480 за одну запись")
    if done and (minutes < DONE_MIN or not note.strip()):
        raise ValueError(f"--готово нужны от {DONE_MIN} минут и заметка с результатом, "
                         "например «парсер CSV работает»")

    day = datetime.date.today() - datetime.timedelta(days=int(yesterday))
    day = day.isoformat()
    log = load()
    stat, _, limit = RULES[category]
    used = sum(e["minutes"] for e in log
               if e["date"] == day and e["category"] == category)
    allowed = max(0, min(minutes, limit - used))
    before = totals(log)
    log.append({"date": day, "category": category, "minutes": minutes,
                "note": note, "done": done})
    after = totals(log)
    save(log)

    print(f"+{after[stat] - before[stat]:g} XP -> {stat} ({day})")
    if allowed < minutes:
        print(f"дневной лимит: учтено {allowed} из {minutes} мин, остальное не даёт опыта")
    if level(after[stat]) > level(before[stat]):
        print(f"Новый уровень! {stat}: {level(before[stat])} -> {level(after[stat])}")
    old_title, new_title = rank(before)[1], rank(after)[1]
    if new_title != old_title:
        print(f"Новое звание! {old_title} -> {new_title}")


def status():
    log = load()
    xp = totals(log)
    total, name = rank(xp)
    print(f"Персонаж: {name} (сумма уровней {total})")
    for stat, value in xp.items():
        n = level(value)
        start, need = 50 * n * (n - 1), 100 * n
        filled = int((value - start) * 10 // need)
        print(f"{stat:<11} ур. {n:>2} [{'#' * filled}{'.' * (10 - filled)}] "
              f"до следующего {start + need - value:g} XP")
    unknown = sorted({e["category"] for e in log} - set(RULES))
    if unknown:
        print(f"внимание: записи без правил не учтены: {', '.join(unknown)}")


def test():
    # Свои правила: настройка RULES и TITLES не ломает проверку расчёта.
    rules = {"a": ("x", 1.5, 240), "b": ("y", 1.0, 60)}

    def rec(day, category, minutes):
        return {"date": day, "category": category, "minutes": minutes}

    assert totals([rec("d1", "a", 200), rec("d1", "a", 60)], rules) == {"x": 360, "y": 0}
    assert totals([rec("d1", "a", 1)] * 300, rules)["x"] == 360
    assert totals([rec("d1", "a", 3)], rules)["x"] == 4.5
    assert totals([rec("d1", "b", 500), rec("d2", "b", 30)], rules)["y"] == 90
    assert totals([rec("d1", "нет", 10)], rules) == {"x": 0, "y": 0}
    done = {"date": "d1", "category": "a", "minutes": 15, "done": True}
    assert totals([done] * 4, rules)["x"] == 60 * 1.5 + 3 * DONE_XP  # 4 задачи, бонус не больше 3
    assert totals([dict(done, minutes=10)], rules)["x"] == 15  # короткая запись без бонуса
    assert [level(v) for v in (0, 99.5, 100, 299.5, 300, 600)] == [1, 1, 2, 2, 3, 4]
    assert title(5, ((5, "н"),)) == "н" and title(6, ((5, "н"),)) == TOP_TITLE
    print("тесты пройдены")


def main(args):
    yesterday = "--вчера" in args
    done = "--готово" in args
    args = [a for a in args if a not in ("--вчера", "--готово")]
    try:
        if args == ["test"]:
            test()
        elif args == ["status"]:
            status()
        elif len(args) >= 3 and args[0] == "add":
            add(args[1], args[2], " ".join(args[3:]), yesterday, done)
        else:
            print(USAGE)
    except json.JSONDecodeError:
        sys.exit(f"ошибка: файл {DB} повреждён, исправь его или восстанови из копии")
    except ValueError as e:
        sys.exit(f"ошибка: {e}\n{USAGE}")


if __name__ == "__main__":
    main(sys.argv[1:])
