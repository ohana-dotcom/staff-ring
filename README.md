# ONE GH Staffing Planner

This repository contains the working specification and spreadsheet template for the ONE group home staffing calculator.

## Contents

- system-spec.md – Complete functional and technical specification for the GAS-based web application that calculates average utilisation and staffing hours.
- 	emplates/平均利用人数計算表_新テンプレ.xlsx – Spreadsheet template (per facility/per fiscal year) that mirrors the current operational workbook.

## Getting Started

1. Review system-spec.md for the full business logic, data structures, API contracts, and UI behaviour.
2. Upload the template spreadsheet to Google Drive and duplicate it per facility. Follow the sheet naming conventions outlined in the spec.
3. Implement the GAS project following the module structure described in the spec (HTML Service + React bundle + Sheets/Calc services).

## Publishing Notes

- Deploy the GAS project as a Web App (Execute as: Me, Access: Anyone with the link).
- Configure the facility metadata and Google Sheet IDs via the GAS Properties service before running in production.

## License

Internal use only.
