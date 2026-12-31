import { authorizedFetch, authorizedPost, getBaseUrl } from "./utils";
import {
  NotificationAdresses,
  PersonalContactAltinn3,
  UserContactInformationAltinn3,
} from "../models/models";
import {
  AuthorizedPartyIdentifiers,
  RolesAndRights,
  RolesAndRightsRequest,
} from "../models/rolesModels";
import {
  NotificationAvailabilityRequest,
  NotificationAvailabilityResponse,
  NotificationLog,
  NotificationShipmentResponse,
} from "../models/notificationModels";
import {
  Altinn2Role,
  PolicyRule,
  Resource,
  ResourceListItem,
  ResourceSearchResult,
} from "../models/resourceModels";
import { PartyModel } from "../models/PartyModel";
import { MaskinportenDelegation } from "../models/delegationModels";

//this file defines which which api endpoints we want to fetch data from

// Header values must be Latin-1 (fetch throws otherwise) and can't contain
// NUL/CR/LF (header injection) — used to validate input before it's sent
// as a request header or route segment.
const hasInvalidHeaderValue = (value: string) => {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code > 255 || code === 0x00 || code === 0x0a || code === 0x0d)
      return true;
  }
  return false;
};

export const fetchOrganizations = async (
  environment: string,
  query: string
) => {
  const trimmedQuery = query.replace(/\s/g, "");

  if (hasInvalidHeaderValue(trimmedQuery)) {
    return [];
  }

  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/organizations/altinn3/search`,
    { headers: { query: trimmedQuery } }
  );

  if (!res.ok) {
    return [];
  }

  const data = await res.json();
  return Array.isArray(data) ? data : [data];
};

export const fetchRolesForOrg = async (
  environment: string,
  request: RolesAndRightsRequest
): Promise<RolesAndRights> => {
  const res = await authorizedPost(
    `${getBaseUrl(environment)}/serviceowner/organizations/altinn3/roles`,
    request
  );
  if (!res.ok) throw new Error((await res.text()) || "Error fetching roles");

  const data = await res.json();
  return data;
};

export const fetchPersonalContacts = async (
  environment: string,
  orgNumber: string
): Promise<PersonalContactAltinn3[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/organizations/altinn3/personalcontacts/org/${orgNumber}`
  );

  if (res.status === 404) {
    return [];
  }

  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching PersonalContacts");

  const data = await res.json();

  return Array.isArray(data) ? data : [data];
};

export const fetchERoles = async (environment: string, orgNumber: string) => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/brreg/${orgNumber}`
  );

  if (res.status === 404) {
    return [];
  }

  if (!res.ok) throw new Error((await res.text()) || "Error fetching ERoles");

  const data = await res.json();
  return data.rollegrupper;
};

export const fetchSsnFromToken = async (
  environment: string,
  ssnToken: string
): Promise<string> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/personalcontacts/${ssnToken}/ssn`
  );

  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching SSN from token");

  const data = await res.json();
  return data.socialSecurityNumber;
};

export const fetchNotificationAddresses = async (
  environment: string,
  orgNumber: string
): Promise<NotificationAdresses[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/organizations/${orgNumber}/altinn3/notificationaddresses`
  );

  if (res.status === 404) {
    return [];
  }

  if (!res.ok)
    throw new Error(
      (await res.text()) || "Error fetching Notification addresses"
    );

  const data = await res.json();
  return Array.isArray(data) ? data : [data];
};

export const fetchNotificationsByShipmentId = async (
  shipmentId: string,
  environment: string
): Promise<NotificationShipmentResponse[] | null> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/notifications/future/shipmentid/${encodeURIComponent(shipmentId)}`
  );

  if (res.status === 404) return null;
  if (!res.ok)
    throw new Error(
      (await res.text()) || "Error fetching notification by shipmentId"
    );

  return await res.json();
};

export const fetchNotificationsAdvancedSearch = async (
  query: string,
  environment: string,
  dateFrom?: string,
  dateTo?: string
): Promise<NotificationShipmentResponse[] | null> => {
  const strippedQuery = query.replace(/\s/g, "");

  if (hasInvalidHeaderValue(strippedQuery)) {
    throw new Error("Ugyldig søketerm");
  }

  const params = new URLSearchParams();
  if (dateFrom) params.set("from", new Date(dateFrom).toISOString());
  if (dateTo) {
    const toDate = new Date(dateTo + "T23:59:59");
    const maxTo = new Date(Date.now() - 60 * 1000);
    params.set("to", (toDate > maxTo ? maxTo : toDate).toISOString());
  }
  const paramsString = params.toString() ? `?${params}` : "";

  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/notifications/future${paramsString}`,
    { headers: { query: strippedQuery } }
  );

  if (res.status === 404) return null;
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching notification by NIN");

  return await res.json();
};

export const fetchNotificationAvailability = async (
  environment: string,
  request: NotificationAvailabilityRequest
): Promise<NotificationAvailabilityResponse> => {
  const res = await authorizedPost(
    `${getBaseUrl(environment)}/notifications/availability`,
    request
  );

  if (!res.ok)
    throw new Error(
      (await res.text()) || "Error fetching notification availability"
    );

  return await res.json();
};

export const fetchResources = async (
  environment: string,
  query: string
): Promise<ResourceSearchResult[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/resource/search?resourceTitle=${encodeURIComponent(query)}`
  );

  if (res.status === 404) return [];
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching resources");

  const data = await res.json();
  return Array.isArray(data) ? data : [data];
};

export const fetchResourceList = async (
  environment: string
): Promise<ResourceListItem[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/resource/resourcelist`
  );
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching resource list");
  return await res.json();
};

export const fetchResourceByIdentifier = async (
  environment: string,
  identifier: string
): Promise<Resource | null> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/resource/${encodeURIComponent(identifier)}`
  );

  if (res.status === 404) return null;
  if (!res.ok)
    throw new Error(
      (await res.text()) || "Error fetching resource by identifier"
    );
  return await res.json();
};

export const fetchResourcePolicyRules = async (
  environment: string,
  identifier: string
): Promise<PolicyRule[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/resource/${encodeURIComponent(identifier)}/policy/rules`
  );
  if (res.status === 404) return [];
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching policy rules");
  const data = await res.json();
  return Array.isArray(data) ? data : [];
};
export const fetchRoleDefinitions = async (
  environment: string
): Promise<Altinn2Role[]> => {
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/rolesList`
  );
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching role definitions");
  return await res.json();
};

export const fetchInternalIds = async (
  query: string,
  environment: string
): Promise<PartyModel> => {
  const strippedQuery = query.replace(/\s/g, "");

  if (hasInvalidHeaderValue(strippedQuery)) {
    throw new Error("Ugyldig søketerm");
  }

  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/parties/lookup`,
    { headers: { value: strippedQuery } }
  );

  if (res.status === 404) {
    throw new Error("Not found");
  }
  if (!res.ok) {
    throw new Error(await res.text());
  }
  return await res.json();
};

export const fetchInternalIdsFromOrg = async (
  orgNumber: string,
  environment: string
): Promise<PartyModel> => {
  console.log(environment);
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/parties/lookup/org/${orgNumber}`
  );
  if (res.status === 400) throw new Error("Ugyldig organisasjonsnummer");
  if (!res.ok) throw new Error("Feil ved henting av intern ID");

  return await res.json();
};

export const fetchUserContactInformationSearch = async (
  environment: string,
  query: string
): Promise<UserContactInformationAltinn3[] | null> => {
  if (hasInvalidHeaderValue(query)) {
    return null;
  }
  const options: RequestInit = { headers: { query: query } };
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/users/altinn3/search`,
    options
  );

  if (!res.ok) {
    return [];
  }
  return await res.json();
};

export const fetchAuthorizedParties = async (
  environment: string,
  nin: string
): Promise<AuthorizedPartyIdentifiers[]> => {
  const options: RequestInit = { headers: { NationalIdentityNumber: nin } };
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/altinn3/authorizedparties`,
    options
  );

  if (res.status === 404) {
    return [];
  }
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching authorized parties");

  const data = await res.json();

  return Array.isArray(data) ? data : [data];
};

export const fetchMaskinportenDelegations = async (
  environment: string,
  supplierOrg: string,
  consumerOrg: string,
  scope?: string
): Promise<MaskinportenDelegation[]> => {
  const params = new URLSearchParams();
  params.set("supplierOrg", supplierOrg);
  params.set("consumerOrg", consumerOrg);
  if (scope) params.set("scope", scope);

  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/serviceowner/maskinporten/delegations?${params}`
  );

  if (res.status === 404) return [];
  if (!res.ok)
    throw new Error((await res.text()) || "Error fetching delegations");

  const data = await res.json();
  return Array.isArray(data) ? data : [data];
};

export const fetchInternalIdsFromSsn = async (
  ssn: string,
  environment: string
): Promise<PartyModel> => {
  if (hasInvalidHeaderValue(ssn)) {
    throw new Error("Ugyldig fødselsnummer");
  }
  const options: RequestInit = { headers: { SocialSecurityNumber: ssn } };
  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/parties/lookup/ssn`,
    options
  );
  if (res.status === 400) throw new Error("Ugyldig fødselsnummer");
  if (!res.ok) throw new Error("Feil ved henting av intern ID");

  return await res.json();
};

export const fetchNotificationLog = async (
  environment: string,
  dialogId?: string,
  transmissionId?: string
): Promise<NotificationLog[]> => {
  const params = new URLSearchParams();
  if (dialogId) params.append("dialogId", dialogId);
  if (transmissionId) params.append("transmissionId", transmissionId);

  const res = await authorizedFetch(
    `${getBaseUrl(environment)}/notifications/log?${params.toString()}`
  );

  if (!res.ok) {
    throw new Error((await res.text()) || "Error fetching notification log");
  }
  return res.json();
};
