"""Izvještaj iz završene istorije partije Balkan 1960 ili Balkan 1950, bez izmjene baze."""

import argparse
import json
import sqlite3
from collections import defaultdict
from contextlib import closing
from pathlib import Path

SCENARIO_STARTS = {("Balkan 1960", 1960), ("Balkan 1950", 1950)}
QUARTERS = {1, 4, 7, 10}
REGULAR_INCOME = (
    "territory_income", "city_tax", "factory_profit", "diaspora_tax", "confederation_contribution"
)


def total_for_complete_year(rows, field):
    if {row["month"] for row in rows} != QUARTERS or len(rows) != len(QUARTERS):
        return None
    values = [row[field] for row in rows]
    return round(sum(values), 2) if all(value is not None for value in values) else None


def read_state_years(db, simulation_id, first_year, end_year, current_turn):
    rows = db.execute(
        """
        WITH ledger AS (
          SELECT state_id, turn_number,
                 SUM(CASE WHEN category = 'territory_income' THEN amount ELSE 0 END) AS territory_income,
                 SUM(CASE WHEN category = 'city_tax' THEN amount ELSE 0 END) AS city_tax,
                 SUM(CASE WHEN category = 'factory_profit' THEN amount ELSE 0 END) AS factory_profit,
                 SUM(CASE WHEN category = 'diaspora_tax' THEN amount ELSE 0 END) AS diaspora_tax,
                 SUM(CASE WHEN category = 'confederation_contribution' THEN amount ELSE 0 END) AS confederation_contribution
            FROM simulation_state_turn_incomes
           WHERE simulation_id = ?
           GROUP BY state_id, turn_number
        )
        SELECT t.state_id, s.name, s.is_confederation, t.year, t.month,
               t.population, t.income, ledger.territory_income, ledger.city_tax,
               ledger.factory_profit, ledger.diaspora_tax, ledger.confederation_contribution
          FROM simulation_state_turn_stats t JOIN simulation_states s ON s.id = t.state_id
          LEFT JOIN ledger ON ledger.state_id = t.state_id AND ledger.turn_number = t.turn_number
         WHERE t.simulation_id = ? AND t.year BETWEEN ? AND ?
           AND t.turn_number < ? AND s.is_un_entity = 0
         ORDER BY t.state_id, t.turn_number
        """,
        (simulation_id, simulation_id, first_year, end_year, current_turn),
    )
    years = defaultdict(list)
    for row in rows:
        years[row["state_id"], row["year"]].append(row)
    return [
        {
            "stateId": state_id,
            "currentName": entries[0]["name"],
            "federationIncome": bool(entries[0]["is_confederation"]),
            "year": year,
            "recordedQuarters": len(entries),
            "grossIncome": total_for_complete_year(entries, "income"),
            "bookedRegularIncome": {
                category: total_for_complete_year(entries, category) for category in REGULAR_INCOME
            },
            "populationAtStartOfYear": (
                entries[0]["population"] if entries[0]["month"] == 1 else None
            ),
        }
        for (state_id, year), entries in years.items()
    ]


def read_world_years(db, simulation_id, first_year, end_year, current_turn):
    # Obrada ekonomije upisuje broj narednog poteza. Prihod i kalendar
    # završene četvrtine pripadaju snimku prethodnog poteza.
    rows = db.execute(
        """
        WITH calendar AS (
          SELECT DISTINCT turn_number, year, month FROM simulation_state_turn_stats
           WHERE simulation_id = ? AND year BETWEEN ? AND ? AND turn_number < ?
        )
        SELECT calendar.year, calendar.month, e.population_before, e.births, e.deaths,
               e.migrants, e.world_migrants
          FROM calendar LEFT JOIN simulation_economy_turns e
            ON e.simulation_id = ? AND e.turn_number = calendar.turn_number + 1
         ORDER BY calendar.turn_number
        """,
        (simulation_id, first_year, end_year, current_turn, simulation_id),
    )
    years = defaultdict(list)
    for row in rows:
        years[row["year"]].append(row)
    report = []
    for year, entries in years.items():
        population = entries[0]["population_before"] if entries[0]["month"] == 1 else None
        all_moves = total_for_complete_year(entries, "migrants")
        foreign_moves = total_for_complete_year(entries, "world_migrants")
        report.append({
            "year": year,
            "quartersWithEconomy": sum(row["population_before"] is not None for row in entries),
            "populationBeforeFirstQuarter": population,
            "births": total_for_complete_year(entries, "births"),
            "deaths": total_for_complete_year(entries, "deaths"),
            "allMigrationMoves": all_moves,
            "internationalMigrationMoves": foreign_moves,
            "otherMigrationMoves": (
                all_moves - foreign_moves if all_moves is not None and foreign_moves is not None else None
            ),
        })
    return report


def build_report(db, simulation_id, years):
    db.row_factory = sqlite3.Row
    simulation = db.execute(
        "SELECT name, map_name, start_year, turn_number FROM simulations WHERE id = ?",
        (simulation_id,),
    ).fetchone()
    # Issue #327: scenario je preimenovan u Balkan 1950 (start 1950); stare partije Balkan 1960 i dalje važe.
    if simulation is None or (simulation["map_name"], simulation["start_year"]) not in SCENARIO_STARTS:
        raise ValueError("Izaberite partiju Balkan 1960 (start 1960) ili Balkan 1950 (start 1950).")
    first_year = simulation["start_year"]
    end_year = first_year + years - 1
    window = (simulation_id, first_year, end_year, simulation["turn_number"])
    return {
        "simulationId": simulation_id,
        "simulationName": simulation["name"],
        "firstYear": first_year,
        "lastYear": end_year,
        "states": read_state_years(db, *window),
        "world": read_world_years(db, *window),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("database", type=Path, help="putanja do SQLite baze ili kopije")
    parser.add_argument("simulation_id", type=int, help="ID partije Balkan 1960 / 1950")
    parser.add_argument("--years", type=int, choices=range(1, 11), default=10)
    args = parser.parse_args()
    database_uri = args.database.resolve().as_uri() + "?mode=ro"
    try:
        with closing(sqlite3.connect(database_uri, uri=True)) as db:
            db.execute("BEGIN")
            report = build_report(db, args.simulation_id, args.years)
    except (sqlite3.Error, ValueError) as error:
        parser.exit(1, f"{error}\n")
    print(json.dumps(report, indent=2, ensure_ascii=False))


if __name__ == "__main__":
    main()
