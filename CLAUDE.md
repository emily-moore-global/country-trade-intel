@AGENTS.md
@README.md
@IMPLEMENTATION_NOTES.md

# Project quick-orientation for future Claude sessions

This is the **Country Trade Sector Intelligence** tool for Moore Global leadership.

- See `README.md` for full architecture.
- See `IMPLEMENTATION_NOTES.md` for what is mocked vs real, what needs real data, and the seam for adding new trade data sources (OECD, OEC Pro).
- The data flow is fixed: HS6 → NAICS6 → Moore Global subsector → Moore Global sector. Don't bypass it.
- 2024 is hard-coded for the MVP. The architecture supports year parameterisation; do not introduce a year selector to the UI without an explicit ask.
- The Phase 1 release ships fixture data only. The OEC client is implemented but not invoked from the page — that's intentional and is wired up in Phase 2.
- Do not expose HS or NAICS codes in the default UI. They live behind the `AdvancedDetails` opt-in panel.
- `react-simple-maps@3` requires `npm install --legacy-peer-deps` for React 19 — this is a known package gap, not a project bug.
