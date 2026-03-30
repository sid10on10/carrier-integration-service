import type { RateRequest, Address, Package } from "../../types/domain";
import type {
  UpsRateRequest,
  UpsAddress,
  UpsPackage,
} from "./ups.types";

export function buildUpsRateRequest(
  request: RateRequest,
  shipperNumber?: string
): UpsRateRequest {
  return {
    RateRequest: {
      Request: {
        SubVersion: "1703",
        RequestOption: request.serviceCode ? "Rate" : "Shop",
      },
      Shipment: {
        Shipper: {
          Name: request.shipper.name ?? request.shipper.company,
          ShipperNumber: shipperNumber,
          Address: mapAddress(request.shipper),
        },
        ShipTo: {
          Name: request.recipient.name ?? request.recipient.company,
          Address: mapAddress(request.recipient),
        },
        ShipFrom: {
          Name: request.shipper.name ?? request.shipper.company,
          Address: mapAddress(request.shipper),
        },
        ...(request.serviceCode && {
          Service: { Code: request.serviceCode },
        }),
        Package: request.packages.map(mapPackage),
        ...(request.includeNegotiatedRates && shipperNumber && {
          ShipmentRatingOptions: {
            NegotiatedRatesIndicator: "1",
          },
        }),
        PickupType: { Code: "01" },
      },
    },
  };
}

function mapAddress(addr: Address): UpsAddress {
  const lines = [addr.street1, addr.street2].filter(Boolean) as string[];
  return {
    AddressLine: lines.length > 0 ? lines : undefined,
    City: addr.city,
    StateProvinceCode: addr.state,
    PostalCode: addr.postalCode,
    CountryCode: addr.countryCode,
  };
}

function mapPackage(pkg: Package): UpsPackage {
  const upsPackage: UpsPackage = {
    PackagingType: { Code: "02" },
    PackageWeight: {
      UnitOfMeasurement: { Code: pkg.weight.unit },
      Weight: pkg.weight.value.toString(),
    },
  };

  if (pkg.dimensions) {
    upsPackage.Dimensions = {
      UnitOfMeasurement: { Code: pkg.dimensions.unit },
      Length: pkg.dimensions.length.toString(),
      Width: pkg.dimensions.width.toString(),
      Height: pkg.dimensions.height.toString(),
    };
  }

  if (pkg.insuredValueCents !== undefined && pkg.insuredValueCents > 0) {
    upsPackage.PackageServiceOptions = {
      InsuredValue: {
        CurrencyCode: "USD",
        MonetaryValue: (pkg.insuredValueCents / 100).toFixed(2),
      },
    };
  }

  return upsPackage;
}
