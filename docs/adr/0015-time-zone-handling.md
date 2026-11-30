# 0015. Time Zone Handling

- **Status:** Proposed
- **Date:** 2026-11-30
- **Category:** Architecture

## Context

Strata analyzes git history. A commit is a point in time, but the results show calendar days: daily trends, weekly and monthly buckets, first and last commit dates. Which day a commit belongs to depends on the time zone: a commit made at 23:30 in Warsaw falls on the next day in UTC.

Mixing the two kinds of values has caused bugs. `formatBucketLabel` parsed a `"YYYY-MM-DD"` key as UTC midnight and formatted it in the browser's zone, so users west of UTC saw every label one day early. The user's time zone is also sent only together with a date range, so an analysis without `limitRange` gives the backend no zone to bucket commits by.

## Decision

We split date values into two kinds and handle each in exactly one place.

**Calendar dates (`ISODateString`, `"YYYY-MM-DD"`)** – a day with no time and no zone.

- The backend decides which day a commit belongs to, using the time zone sent by the frontend.
- The frontend never shifts a calendar date between zones. It may do calendar arithmetic on it (week start, month, comparisons) with `UTC` methods only, and formats it with `timeZone: 'UTC'` or as local midnight built from its parts – never by parsing it as an instant and formatting it locally.

**Instants (`analysisStartedAt`, `analysisFinishedAt`, …)** – a point in time.

- The backend sends instants as ISO 8601 with an offset (`2026-11-30T10:45:00Z`), never as a zone-less local time.
- The frontend displays instants in the browser's time zone.

**Contract between frontend and backend**

- The frontend sends the user's IANA zone (`Intl.DateTimeFormat().resolvedOptions().timeZone`) with every analysis request, not only with a date range.
- Range bounds (`startDate`, `endDate`) are calendar dates in that zone, inclusive.
- The backend buckets commits and computes all calendar dates in that zone and stores the zone with the analysis, so results opened later or on another device show the same days.

## Alternatives Considered

- **Bucket everything in UTC** – simple and stable, but a user in Los Angeles would see an evening commit on the next day.
- **Bucket by the commit author's own zone** – reflects the author's working day, but one chart would mix days from different zones and the range bounds would have no single meaning.
- **Send instants and bucket on the frontend** – the frontend would need every commit timestamp, which is far more data than daily trends.

## Consequences

- **Positive:** one owner per decision – the backend picks the day, the frontend only displays it – so labels match the data in every zone.
- **Negative:** results depend on the zone chosen at analysis time; a user who changes zones sees days from the original analysis.
- **Follow-ups:**
  - Frontend: send `timezone` outside `range` in `constructPendingAnalysis` and `constructConnectionParams`.
  - Backend: accept `timezone` on every request, bucket in it, store it with the analysis and return it with the results.
  - Backend and frontend: switch `ISOLocalDateTime` to ISO 8601 with an offset; `LocalizedDatePipe` currently reads it as browser-local time.
  - Tests: run date-related tests with `TZ` set to zones on both sides of UTC (e.g. `America/Los_Angeles`, `Pacific/Kiritimati`) from PowerShell, since Git Bash does not pass `TZ` to Windows programs.

## References

- [MDN: Intl.DateTimeFormat `timeZone`](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Intl/DateTimeFormat/DateTimeFormat#timezone)
- [IANA Time Zone Database](https://www.iana.org/time-zones)
