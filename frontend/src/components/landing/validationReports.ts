export const BROKEN_FILE_REPORT = {
  fileName: "acme_claims_nov28.csv",
  expectedPattern: "ACME_CLAIMS_20261128_001.csv",
  rowsScanned: 1420,
  status: "failed",
  errors: [
    {
      row: "Filename",
      field: "file_pattern",
      value: "acme_claims_nov28.csv",
      issue: "Does not match {client_code}_CLAIMS_{YYYYMMDD}_{batch_seq}.csv",
    },
    {
      row: "Row 14",
      field: "service_date",
      value: '"11/28/26"',
      issue: "Invalid date format. Expected strict ISO YYYY-MM-DD",
    },
    {
      row: "Row 22",
      field: "billed_amount",
      value: "null / empty",
      issue: "Required field missing value (min: 0.01)",
    },
    {
      row: "Row 89",
      field: "claim_status",
      value: '"PAID"',
      issue: "Value not in allowed enum [PENDING, APPROVED, DENIED]",
    },
  ],
};

export const CLEAN_FILE_REPORT = {
  fileName: "ACME_CLAIMS_20261128_001.csv",
  expectedPattern: "ACME_CLAIMS_20261128_001.csv",
  rowsScanned: 1420,
  status: "passed",
  errors: [],
};
