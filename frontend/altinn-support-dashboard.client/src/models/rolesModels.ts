export interface AuthorizedInstanceDto {
  resourceId?: string;
  instanceId?: string;
  instanceRef?: string;
}

export interface AuthorizedResourceDto {
  identifier: string;
  // null when the resource is not found in the resource registry
  name?: string | null;
}

export interface RolesAndRights {
  name: string;
  organizationnumber: string;
  authorizedAccessPackages?: string[];
  authorizedResourceDetails?: AuthorizedResourceDto[];
  authorizedRoles?: string[];
  authorizedInstances?: AuthorizedInstanceDto[];
}

export interface RolesAndRightsRequest {
  value: string;
  partyFilter: PartyFilter[];
}

export interface PartyFilter {
  value: string;
}

export interface AuthorizedPartyIdentifiers {
  organizationNumber?: string;
  displayedSocialSecurityNumber?: string;
  ssnToken?: string;
  name: string;
}
