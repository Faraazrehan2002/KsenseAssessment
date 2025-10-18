# KSense Healthcare API Assessment

## How to run
```bash
npm i
# analyze without submitting
DRY_RUN=1 API_KEY="..." npm start
# submit results (uses POST /api/submit-assessment)
API_KEY="..." npm start

Notes

Robust retry on 429/500/503 with exponential backoff.

Pagination loops until hasNext===false or data.length < limit to handle inconsistent responses.

BP parsing tolerates "systolic/diastolic" and flags invalid patterns as data quality issues.

Scoring exactly per spec:

BP: Normal=1, Elevated=2, Stage1=3, Stage2=4 (choose higher stage if sys/dia differ)

Temp: ≤99.5=0, 99.6–100.9=1, ≥101.0=2

Age: <40=1, 40–65=1, >65=2

Alert lists are de-duplicated.
