#!/usr/bin/env bash
set -euo pipefail

API_BASE_URL="${API_BASE_URL:-http://127.0.0.1:8000}"

echo "Creating patient..."
PATIENT_JSON=$(curl -s -X POST "$API_BASE_URL/api/patients" \
  -H "Content-Type: application/json" \
  -d '{"name":"Jane Smith","date_of_birth":"1985-04-22"}')
PATIENT_ID=$(echo "$PATIENT_JSON" | python -c 'import json,sys; print(json.load(sys.stdin)["id"])')
echo "Patient ID: $PATIENT_ID"

echo "Creating insurance..."
INSURANCE_JSON=$(curl -s -X POST "$API_BASE_URL/api/insurance" \
  -H "Content-Type: application/json" \
  -d '{"payer":"Blue Cross","member_id":"ABC123","plan_type":"PPO"}')
INSURANCE_ID=$(echo "$INSURANCE_JSON" | python -c 'import json,sys; print(json.load(sys.stdin)["id"])')
echo "Insurance ID: $INSURANCE_ID"

echo "Running claim readiness..."
curl -s -X POST "$API_BASE_URL/api/claim-readiness" \
  -H "Content-Type: application/json" \
  -d "{\"patient_id\":\"$PATIENT_ID\",\"insurance_id\":\"$INSURANCE_ID\",\"date_of_service\":\"2025-01-19\",\"cpt_code\":\"99213\",\"icd_code\":\"R10.9\"}"
echo
