export const VALID_TOKEN_RESPONSE = {
  access_token: "eyJraWQiOiI2NGQ1NjRlOC1iYTBmLTQ4MDItODU0Zi1mMWQwNjkwNTE2MzYiLCJ0eXAiOiJKV1QiLCJhbGciOiJSUzM4NCJ9.test",
  token_type: "Bearer",
  issued_at: String(Date.now()),
  expires_in: 14400, // 4 hours
  status: "approved",
  scope: "public",
  client_id: "test-client-id",
  authorized_user: "UPS",
};

export const AUTH_ERROR_RESPONSE = {
  response: {
    errors: [
      { code: "10400", message: "Invalid Authentication Information." },
    ],
  },
};

export const RATE_SHOP_RESPONSE = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
      Alert: [
        {
          Code: "110971",
          Description:
            "Your invoice may vary from the displayed reference rates",
        },
      ],
    },
    RatedShipment: [
      {
        Service: { Code: "03", Description: "UPS Ground" },
        RatedShipmentAlert: [
          {
            Code: "110971",
            Description: "Your invoice may vary from the displayed reference rates",
          },
        ],
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "2.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
        RatedPackage: [
          {
            TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
            ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
            Weight: "1.5",
            BillingWeight: {
              UnitOfMeasurement: { Code: "LBS" },
              Weight: "2.0",
            },
            Surcharges: [
              {
                Code: "375",
                Description: "Fuel Surcharge",
                Amount: { CurrencyCode: "USD", MonetaryValue: "1.26" },
              },
            ],
          },
        ],
        TimeInTransit: {
          ServiceSummary: {
            EstimatedArrival: {
              Arrival: { Date: "20260402", Time: "235900" },
              BusinessDaysInTransit: "3",
              DayOfWeek: "THURSDAY",
            },
          },
        },
      },
      {
        Service: { Code: "02", Description: "UPS 2nd Day Air" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "2.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "32.47" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "32.47" },
        RatedPackage: [
          {
            TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "32.47" },
            ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "32.47" },
            Weight: "1.5",
            BillingWeight: { UnitOfMeasurement: { Code: "LBS" }, Weight: "2.0" },
            Surcharges: [
              {
                Code: "375",
                Description: "Fuel Surcharge",
                Amount: { CurrencyCode: "USD", MonetaryValue: "3.25" },
              },
              {
                Code: "415",
                Description: "Residential Delivery",
                Amount: { CurrencyCode: "USD", MonetaryValue: "5.20" },
              },
            ],
          },
        ],
        TimeInTransit: {
          ServiceSummary: {
            EstimatedArrival: {
              Arrival: { Date: "20260331", Time: "235900" },
              BusinessDaysInTransit: "2",
              DayOfWeek: "TUESDAY",
            },
          },
        },
      },
      {
        Service: { Code: "01", Description: "UPS Next Day Air" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS", Description: "Pounds" },
          Weight: "2.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "76.82" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "76.82" },
        RatedPackage: [
          {
            TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "76.82" },
            ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "76.82" },
            Weight: "1.5",
            BillingWeight: { UnitOfMeasurement: { Code: "LBS" }, Weight: "2.0" },
          },
        ],
      },
    ],
  },
};

export const NEGOTIATED_RATE_RESPONSE = {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: "1", Description: "Success" },
    },
    RatedShipment: [
      {
        Service: { Code: "03", Description: "UPS Ground" },
        BillingWeight: {
          UnitOfMeasurement: { Code: "LBS" },
          Weight: "2.0",
        },
        TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
        ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
        TotalCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
        NegotiatedRateCharges: {
          TotalCharge: { CurrencyCode: "USD", MonetaryValue: "9.40" },
        },
        RatedPackage: [
          {
            TransportationCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
            ServiceOptionsCharges: { CurrencyCode: "USD", MonetaryValue: "0.00" },
            TotalCharges: { CurrencyCode: "USD", MonetaryValue: "12.53" },
            Weight: "1.5",
            BillingWeight: { UnitOfMeasurement: { Code: "LBS" }, Weight: "2.0" },
          },
        ],
      },
    ],
  },
};

export const UPS_400_INVALID_ADDRESS = {
  response: {
    errors: [
      {
        code: "10001",
        message: "The requested service is unavailable between the selected locations.",
      },
    ],
  },
};

export const UPS_401_UNAUTHORIZED = {
  response: {
    errors: [{ code: "250003", message: "Invalid Access License number." }],
  },
};

export const UPS_429_RATE_LIMITED = {
  message: "Too Many Requests",
};

export const UPS_500_SERVER_ERROR = {
  response: {
    errors: [{ code: "9900100", message: "Internal server error" }],
  },
};

export const MALFORMED_RESPONSE = "this is not json at all {{{{";
