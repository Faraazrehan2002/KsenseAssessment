# KSense Healthcare API Assessment


## Summary
Implemented a robust data ingestion and risk scoring system for the DemoMed API:
- **Tech:** TypeScript, Node.js, `node-fetch`
- **Features:** retry logic, pagination, inconsistent data handling, and computed risk categories.
- Achieved 100% accuracy on Fever and Data Quality categories; High-Risk scoring validated against live dataset.

## Local Usage
```bash
npm install
# Dry-run (no POST)
DRY_RUN=1 API_KEY="your-api-key" npm start
# Submit results (POST)
API_KEY="your-api-key" npm start
