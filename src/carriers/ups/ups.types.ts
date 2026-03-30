export interface UpsTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number; // seconds
  issued_at: string;  // epoch ms as string
}


export interface UpsAddress {
  AddressLine?: string[];
  City: string;
  StateProvinceCode: string;
  PostalCode: string;
  CountryCode: string;
}

export interface UpsShipper {
  Name?: string;
  ShipperNumber?: string;
  Address: UpsAddress;
}

export interface UpsShipTo {
  Name?: string;
  Address: UpsAddress;
}

export interface UpsShipFrom {
  Name?: string;
  Address: UpsAddress;
}

export interface UpsPackageWeight {
  UnitOfMeasurement: { Code: "LBS" | "KGS" | "OZS" };
  Weight: string;
}

export interface UpsPackageDimensions {
  UnitOfMeasurement: { Code: "IN" | "CM" };
  Length: string;
  Width: string;
  Height: string;
}

export interface UpsPackage {
  PackagingType: { Code: string };
  Dimensions?: UpsPackageDimensions;
  PackageWeight: UpsPackageWeight;
  PackageServiceOptions?: {
    InsuredValue?: { CurrencyCode: string; MonetaryValue: string };
  };
}

export interface UpsRequestedShipment {
  Shipper: UpsShipper;
  ShipTo: UpsShipTo;
  ShipFrom: UpsShipFrom;
  Service?: { Code: string };
  Package: UpsPackage[];
  ShipmentRatingOptions?: {
    NegotiatedRatesIndicator?: string;
    UserLevelDiscountIndicator?: string;
  };
  DeliveryTimeInformation?: {
    PackageBillType: string;
  };
  PickupType?: { Code: string };
}

export interface UpsRateRequest {
  RateRequest: {
    Request?: {
      SubVersion?: string;
      RequestOption?: string;
    };
    Shipment: UpsRequestedShipment;
  };
}


export interface UpsMonetaryValue {
  CurrencyCode: string;
  MonetaryValue: string;
}

export interface UpsCharge {
  CurrencyCode: string;
  MonetaryValue: string;
}

export interface UpsSurcharge {
  Code?: string;
  Description?: string;
  Amount?: UpsCharge;
}

export interface UpsRatedShipment {
  Service: { Code: string; Description?: string };
  RatedShipmentAlert?: { Code: string; Description: string }[];
  BillingWeight: {
    UnitOfMeasurement: { Code: string };
    Weight: string;
  };
  TransportationCharges: UpsCharge;
  ServiceOptionsCharges: UpsCharge;
  TaxCharges?: UpsCharge;
  TotalCharges: UpsCharge;
  NegotiatedRateCharges?: {
    TotalCharge: UpsCharge;
  };
  RatedPackage: Array<{
    TransportationCharges: UpsCharge;
    ServiceOptionsCharges: UpsCharge;
    TotalCharges: UpsCharge;
    Weight: string;
    BillingWeight: {
      UnitOfMeasurement: { Code: string };
      Weight: string;
    };
    Surcharges?: UpsSurcharge[];
  }>;
  TimeInTransit?: {
    PickupDate?: string;
    DocumentsOnlyIndicator?: string;
    PackageBillType?: string;
    ServiceSummary?: {
      Service?: { Description?: string };
      EstimatedArrival?: {
        Arrival?: { Date?: string; Time?: string };
        BusinessDaysInTransit?: string;
        DayOfWeek?: string;
        CustomerCommittedDayOfWeek?: string;
        DelayCount?: string;
        HolidayCount?: string;
        RestDays?: string;
        TotalTransitDays?: string;
      };
      SaturdayDelivery?: string;
      SaturdayPickup?: string;
    };
  };
}

export interface UpsRateResponse {
  RateResponse: {
    Response: {
      ResponseStatus: { Code: string; Description: string };
      Alert?: Array<{ Code: string; Description: string }>;
    };
    RatedShipment: UpsRatedShipment[];
  };
}


export interface UpsErrorResponse {
  response?: {
    errors?: Array<{
      code: string;
      message: string;
    }>;
  };
}
