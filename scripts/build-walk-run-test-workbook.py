"""Build the editable walk/run functional QA workbook from the maintained plan."""
from __future__ import annotations

import json
import re
from pathlib import Path

from openpyxl import Workbook, load_workbook
from openpyxl.formatting.rule import FormulaRule
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "outputs" / "walk-run-functional-2026-12-12"
PLAN = ROOT / "docs" / "WALK_RUN_TRACKER_TEST_PLAN.md"
RESULTS = OUT / "logic-results.json"
TARGET = OUT / "AVFIT_Walk_Run_Functional_Test_Plan.xlsx"

GREEN = "087F68"
DARK = "163B35"
PALE = "E5F5EF"
LIGHT = "F3F7F6"
LINE = "D7E4E0"
WHITE = "FFFFFF"
GRAY = "596B68"
AMBER = "FFF2CC"
RED = "FDE2E2"
FONT = "Arial"


def parse_cases() -> list[list[str]]:
    rows: list[list[str]] = []
    in_table = False
    for line in PLAN.read_text(encoding="utf-8").splitlines():
        if line.startswith("| ID | Priority | Scenario and procedure | Expected result |"):
            in_table = True
            continue
        if in_table and line.startswith("|---"):
            continue
        if in_table and line.startswith("|"):
            cells = [cell.strip().replace("<br>", "\n") for cell in line.strip().strip("|").split("|")]
            if len(cells) != 4 or not cells[0].strip():
                continue
            case_id, priority, scenario, expected = cells
            area = "Walking Analyzer" if case_id.startswith("WA-") else "Run and Walk"
            rows.append([case_id, priority, area, scenario, expected, "", "Not Run", "", "", ""])
        elif in_table:
            break
    return rows


def write_workbook() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    cases = parse_cases()
    results = json.loads(RESULTS.read_text(encoding="utf-8"))
    assert len(cases) == 27, f"Expected 27 functional cases, found {len(cases)}"
    assert results["failed"] == 0

    wb = Workbook()
    overview = wb.active
    overview.title = "Overview"
    functional = wb.create_sheet("Functional Cases")
    logic = wb.create_sheet("Logic Checks")
    wb.calculation.fullCalcOnLoad = True
    wb.calculation.forceFullCalc = True
    wb.calculation.calcMode = "auto"

    for ws in wb.worksheets:
        ws.sheet_view.showGridLines = False
        ws.sheet_properties.pageSetUpPr.fitToPage = True
        ws.page_setup.orientation = "landscape"
        ws.page_setup.fitToWidth = 1
        ws.page_setup.fitToHeight = 0
        ws.page_margins.left = 0.25
        ws.page_margins.right = 0.25
        ws.page_margins.top = 0.35
        ws.page_margins.bottom = 0.35

    thin_green = Side(style="thin", color=LINE)

    def title(ws, value: str, end_col: int, tab_name: str) -> None:
        ws.cell(2, 2, value)
        ws.cell(2, 2).font = Font(name=FONT, size=14, bold=True, color=DARK)
        ws.cell(3, 2, tab_name)
        ws.cell(3, 2).font = Font(name=FONT, size=10, italic=True, color=GRAY)
        for col in range(2, end_col + 1):
            ws.cell(2, col).border = Border(bottom=thin_green)
        ws.row_dimensions[1].height = 7.5
        ws.row_dimensions[2].height = 22
        ws.row_dimensions[3].height = 15
        ws.row_dimensions[4].height = 7.5

    title(overview, "Walking and Running Functional Test Plan", 3, "Overview")
    overview.append([])
    overview.cell(5, 2, "Metric")
    overview.cell(5, 3, "Value")
    metrics = [
        ("Total test cases", "=COUNTA('Functional Cases'!A6:A32)+COUNTA('Logic Checks'!A6:A25)"),
        ("Executed", '=COUNTIF(\'Functional Cases\'!G6:G32,"Pass")+COUNTIF(\'Functional Cases\'!G6:G32,"Fail")+COUNTIF(\'Functional Cases\'!G6:G32,"Blocked")+COUNTIF(\'Logic Checks\'!G6:G25,"Pass")+COUNTIF(\'Logic Checks\'!G6:G25,"Fail")+COUNTIF(\'Logic Checks\'!G6:G25,"Blocked")'),
        ("Passed", '=COUNTIF(\'Functional Cases\'!G6:G32,"Pass")+COUNTIF(\'Logic Checks\'!G6:G25,"Pass")'),
        ("Failed", '=COUNTIF(\'Functional Cases\'!G6:G32,"Fail")+COUNTIF(\'Logic Checks\'!G6:G25,"Fail")'),
        ("Blocked", '=COUNTIF(\'Functional Cases\'!G6:G32,"Blocked")+COUNTIF(\'Logic Checks\'!G6:G25,"Blocked")'),
        ("Not run", "=C6-C7"),
        ("Execution coverage", "=IFERROR(C7/C6,0)"),
        ("Pass rate of executed", "=IFERROR(C8/C7,0)"),
    ]
    for row_idx, (label, formula) in enumerate(metrics, 6):
        overview.cell(row_idx, 2, label)
        overview.cell(row_idx, 3, formula)
    overview.cell(15, 2, "Release gate")
    overview.cell(15, 3, '=IF(AND(C9=0,C10=0,C11=0),"PASS","OPEN")')
    overview.cell(17, 2, "How to use")
    instructions = [
        "Run each Functional Case on the stated device and route. Enter the measured outcome, status, device/build and evidence. Mark Blocked only when a dependency prevents execution.",
        "Logic Checks contain the deterministic rerun results. Repeat them with node scripts/test-gps-functional.cjs.",
        "P0 GPS cases must pass on a real device outdoors before claiming tracker readiness. Emulator and logic checks do not establish real-world GPS accuracy.",
    ]
    for idx, text in enumerate(instructions, 18):
        overview.cell(idx, 2, text)
        overview.merge_cells(start_row=idx, start_column=2, end_row=idx, end_column=3)
        overview.row_dimensions[idx].height = 34
        overview.cell(idx, 2).alignment = Alignment(wrap_text=True, vertical="center")
        overview.cell(idx, 2).font = Font(name=FONT, size=10, color=GRAY)

    title(functional, "Walking and Running Functional Test Cases", 10, "Functional Cases")
    headers = ["ID", "Priority", "Activity", "Scenario and procedure", "Expected result", "Actual result", "Status", "Evidence, device and build", "Defect ID", "Tester notes"]
    # Place title on B2 but keep the test table's requested ten fields across A:J.
    for col, header in enumerate(headers, 1):
        functional.cell(5, col, header)
    for row_idx, row in enumerate(cases, 6):
        for col, value in enumerate(row, 1):
            functional.cell(row_idx, col, value)

    title(logic, "Deterministic GPS and Route Logic Checks", 8, "Logic Checks")
    logic_headers = ["ID", "Check", "Test input", "Expected result", "Actual result", "Status", "Evidence", "Defect / notes"]
    for col, header in enumerate(logic_headers, 1):
        logic.cell(5, col, header)
    for row_idx, result in enumerate(results["results"], 6):
        logic.cell(row_idx, 1, f"LOGIC-{row_idx-5:02d}")
        logic.cell(row_idx, 2, result["title"])
        logic.cell(row_idx, 3, "See test case in scripts/test-gps-functional.cjs")
        logic.cell(row_idx, 4, "The check matches its asserted behavior.")
        logic.cell(row_idx, 5, result["actual"])
        logic.cell(row_idx, 6, result["status"].title())
        logic.cell(row_idx, 7, "node scripts/test-gps-functional.cjs")
        logic.cell(row_idx, 8, "Rerun on 2026-12-12")

    # Functional table has ten fields, header/body status is column G.
    validation = DataValidation(type="list", formula1='"Not Run,Pass,Fail,Blocked"', allow_blank=False)
    validation.error = "Choose Not Run, Pass, Fail, or Blocked."
    validation.errorTitle = "Invalid test status"
    validation.prompt = "Update after executing this test case."
    validation.promptTitle = "Test execution"
    functional.add_data_validation(validation)
    validation.add(f"G6:G{5+len(cases)}")
    logic_validation = DataValidation(type="list", formula1='"Not Run,Pass,Fail,Blocked"', allow_blank=False)
    logic.add_data_validation(logic_validation)
    logic_validation.add(f"F6:F{5+len(results['results'])}")

    def style_table(ws, end_col: int, end_row: int, status_col: int) -> None:
        for cell in ws[5][:end_col]:
            cell.fill = PatternFill("solid", fgColor=GREEN)
            cell.font = Font(name=FONT, size=10, bold=True, color=WHITE)
            cell.alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
        ws.row_dimensions[5].height = 32
        for row in ws.iter_rows(min_row=6, max_row=end_row, min_col=1, max_col=end_col):
            for cell in row:
                cell.font = Font(name=FONT, size=10, color=DARK)
                cell.alignment = Alignment(vertical="top", wrap_text=True)
                cell.border = Border(bottom=thin_green)
            row[status_col - 1].alignment = Alignment(horizontal="center", vertical="center", wrap_text=True)
            ws.row_dimensions[row[0].row].height = 54
        status_letter = ws.cell(5, status_col).column_letter
        status_range = f"{status_letter}6:{status_letter}{end_row}"
        ws.conditional_formatting.add(status_range, FormulaRule(formula=[f'{status_letter}6="Fail"'], fill=PatternFill("solid", fgColor=RED), font=Font(color="991B1B", bold=True)))
        ws.conditional_formatting.add(status_range, FormulaRule(formula=[f'{status_letter}6="Pass"'], fill=PatternFill("solid", fgColor="E7F5EC"), font=Font(color="166534", bold=True)))
        ws.conditional_formatting.add(status_range, FormulaRule(formula=[f'{status_letter}6="Not Run"'], fill=PatternFill("solid", fgColor=AMBER), font=Font(color="7F6000")))
        ws.freeze_panes = "A6"
        ws.auto_filter.ref = f"A5:{ws.cell(end_row, end_col).coordinate}"

    style_table(functional, 10, 5 + len(cases), 7)
    style_table(logic, 8, 5 + len(results["results"]), 6)

    for col, width in {"A": 13, "B": 11, "C": 20, "D": 54, "E": 57, "F": 44, "G": 14, "H": 30, "I": 16, "J": 28}.items():
        functional.column_dimensions[col].width = width
    for col, width in {"A": 13, "B": 48, "C": 46, "D": 48, "E": 40, "F": 14, "G": 35, "H": 27}.items():
        logic.column_dimensions[col].width = width

    overview.column_dimensions["A"].width = 3
    overview.column_dimensions["B"].width = 30
    overview.column_dimensions["C"].width = 90
    for cell in overview[5][1:3]:
        cell.fill = PatternFill("solid", fgColor=GREEN)
        cell.font = Font(name=FONT, size=10, bold=True, color=WHITE)
        cell.alignment = Alignment(horizontal="center", vertical="center")
    for row_idx in range(6, 14):
        overview.cell(row_idx, 2).font = Font(name=FONT, size=10, bold=True, color=DARK)
        overview.cell(row_idx, 3).font = Font(name=FONT, size=10, color=DARK)
        overview.cell(row_idx, 2).border = Border(bottom=thin_green)
        overview.cell(row_idx, 3).border = Border(bottom=thin_green)
    overview["C12"].number_format = "0%"
    overview["C13"].number_format = "0%"
    overview["B15"].fill = overview["C15"].fill = PatternFill("solid", fgColor=PALE)
    overview["B15"].font = overview["C15"].font = Font(name=FONT, size=11, bold=True, color=DARK)
    overview["B17"].font = Font(name=FONT, size=11, bold=True, color=GREEN)
    overview.freeze_panes = "B5"

    wb.save(TARGET)
    # Reopen the saved file to verify its actual structure and seeded results.
    checked = load_workbook(TARGET, data_only=False)
    assert checked.sheetnames == ["Overview", "Functional Cases", "Logic Checks"]
    assert checked["Functional Cases"].max_row == 32
    assert checked["Logic Checks"].max_row == 25
    assert checked["Overview"]["C6"].value.startswith("=COUNTA(")
    assert checked["Functional Cases"]["G6"].value == "Not Run"
    assert checked["Logic Checks"]["F6"].value == "Pass"
    print(f"Workbook created: {TARGET}")
    print(f"Functional cases: {len(cases)}. Deterministic checks: {results['total']}, passed: {results['passed']}, failed: {results['failed']}.")


if __name__ == "__main__":
    write_workbook()
