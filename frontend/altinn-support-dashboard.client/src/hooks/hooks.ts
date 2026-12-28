import { useState, useEffect, useMemo } from "react";
import {
  ERRoles,
  NotificationAdresses,
  PersonalContactAltinn3,
} from "../models/models";
import {
  getFormattedDateTime,
  fetchUserDetails,
  extractIdFromUrn,
} from "../utils/utils";
import {
  useMutation,
  useQuery,
  useQueryClient,
  UseQueryResult,
} from "@tanstack/react-query";
import {
  fetchAuthorizedParties,
  fetchERoles,
  fetchInternalIds,
  fetchMaskinportenDelegations,
  fetchNotificationAddresses,
  fetchNotificationAvailability,
  fetchNotificationLog,
  fetchNotificationsAdvancedSearch,
  fetchNotificationsByShipmentId,
  fetchOrganizations,
  fetchPersonalContacts,
  fetchResourceByIdentifier,
  fetchResourceList,
  fetchResourcePolicyRules,
  fetchResources,
  fetchRoleDefinitions,
  fetchRolesForOrg,
  fetchSsnFromToken,
  fetchUserContactInformationSearch,
} from "../utils/api";
import {
  NotificationAvailabilityRequest,
  NotificationAvailabilityResponse,
} from "../models/notificationModels";
import {
  CorrespondenceResponse,
  CorrespondenceUploadFormData,
} from "../models/correspondenceModels";
import { sendCorrespondence } from "../utils/correspondenceApi";
import {
  deleteDialogById,
  fetchDialogByUrn,
  fetchDialogDetails,
} from "../utils/dialogportenApi";
import {
  DeleteDialogRequest,
  DeleteDialogResponse,
  DialogDetails,
  DialogDto,
} from "../models/dialogModels";
import { toast } from "react-toastify";
import {
  AuthorizedPartyIdentifiers,
  RolesAndRights,
  RolesAndRightsRequest,
} from "../models/rolesModels";
import { Altinn2Role, PolicyRule, Resource } from "../models/resourceModels";
import { MaskinportenDelegation } from "../models/delegationModels";
import {
  NotificationSendResponse,
} from "../models/notificationSendModels";
import { sendTestEmail, SendTestEmailArgs } from "../utils/notificationSendApi";

export function useUserDetails() {
  const [userName, setUserName] = useState("Du er ikke innlogget");
  const [userEmail, setUserEmail] = useState("");
  useEffect(() => {
    fetchUserDetails().then(({ name, email }) => {
      setUserName(name);
      setUserEmail(email);
    });
  }, []);
  return { userName, userEmail };
}

export function useCurrentDateTime() {
  const [currentDateTime, setCurrentDateTime] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentDateTime(new Date());
    }, 1000);
    return () => clearInterval(timer);
  }, []);
  const { formattedTime, formattedDate } =
    getFormattedDateTime(currentDateTime);
  return { currentDateTime, formattedTime, formattedDate };
}

export function useOrgSearch(environment: string, query: string) {
  const orgQuery = useQuery({
    queryKey: ["organizations", environment, query],
    queryFn: () => fetchOrganizations(environment, query),
    retry: false,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
    enabled: !!query, // only run when query is non-empty
  });

  return {
    orgQuery,
  };
}

export function useAuthorizedParties(environment: string, nin?: string) {
  return useQuery<AuthorizedPartyIdentifiers[], Error>({
    queryKey: ["authorizedParties", environment, nin],
    queryFn: () => fetchAuthorizedParties(environment, nin!),
    enabled: !!nin,
    retry: false,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
  });
}

export function useUserContactSearch(environment: string, query: string) {
  const userQuery = useQuery({
    queryKey: ["userContactInfoSearch", environment, query],
    queryFn: () => fetchUserContactInformationSearch(environment, query),
    retry: false,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
    enabled: !!query,
  });

  return { userQuery };
}

export function useOrgDetails(environment: string, orgNumber?: string) {
  const contactsQuery: UseQueryResult<PersonalContactAltinn3[], Error> =
    useQuery({
      queryKey: ["contacts", environment, orgNumber],
      queryFn: () => fetchPersonalContacts(environment, orgNumber!),
      enabled: !!orgNumber,
      retry: false,
      staleTime: 2 * 60 * 1000, // fresh for 2 minutes
      refetchOnWindowFocus: false,
    });

  const ERolesQuery: UseQueryResult<ERRoles[], Error> = useQuery({
    queryKey: ["erroles", environment, orgNumber],
    queryFn: () => fetchERoles(environment, orgNumber!),
    enabled: !!orgNumber,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
    retry: false,
  });
  const notificationAdressesQuery: UseQueryResult<
    NotificationAdresses[],
    Error
  > = useQuery({
    queryKey: ["notificationAdresses", environment, orgNumber],
    queryFn: () => fetchNotificationAddresses(environment, orgNumber!),
    enabled: !!orgNumber,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
    retry: false,
  });

  return {
    contactsQuery,
    ERolesQuery,
    notificationAdressesQuery,
  };
}

export const useRoles = (
  environment: string,
  request: RolesAndRightsRequest
) => {
  const rolesQuery: UseQueryResult<RolesAndRights, Error> = useQuery({
    queryKey: ["roles", environment, request],
    queryFn: () => fetchRolesForOrg(environment, request),
    enabled:
      !!request.partyFilter &&
      !!request.value &&
      !!(request.partyFilter.length >= 1), // only run if both exist
    retry: false,
    staleTime: 2 * 60 * 1000, // fresh for 2 minutes
    refetchOnWindowFocus: false,
  });

  return rolesQuery;
};

export const useSsnFromToken = (environment: string, ssnToken?: string) => {
  return useQuery({
    queryKey: ["ssn", environment, ssnToken],
    queryFn: () => fetchSsnFromToken(environment, ssnToken!),
    enabled: false, // only run when explicitly called
    staleTime: 0, // always refetch to ensure ssn is fresh
  });
};

export const useCorrespondencePost = () => {
  return useMutation<
    CorrespondenceResponse,
    Error,
    CorrespondenceUploadFormData
  >({
    mutationFn: sendCorrespondence,
    onSuccess: () => {
      toast.info("Melding sendt");
    },
    onError: (err) => {
      toast.error(`Feil under sending av melding ${err.message}`);
    },
  });
};

export function useInternalIdLookup(query: string, environment: string) {
  return useQuery({
    queryKey: ["internalIdLookup", environment, query],
    queryFn: () => fetchInternalIds(query, environment),
    enabled: !!query && !!environment,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useNotificationsByShipmentId(
  shipmentId: string,
  environment: string
) {
  const notificationQuery = useQuery({
    queryKey: ["notificationsByShipmentId", shipmentId, environment],
    queryFn: () => fetchNotificationsByShipmentId(shipmentId, environment),
    enabled: !!shipmentId,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return notificationQuery;
}

export function useNotificationsAdvanced(
  query: string,
  environment: string,
  dateFrom?: string,
  dateTo?: string
) {
  return useQuery({
    queryKey: ["notificationsByNin", query, environment, dateFrom, dateTo],
    queryFn: () =>
      fetchNotificationsAdvancedSearch(query, environment, dateFrom, dateTo),
    enabled: query.length > 0,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useNotificationAvailability() {
  return useMutation<
    NotificationAvailabilityResponse,
    Error,
    { environment: string; request: NotificationAvailabilityRequest }
  >({
    mutationFn: ({ environment, request }) =>
      fetchNotificationAvailability(environment, request),
  });
}

export function useResourceSearch(environment: string, query: string) {
  const resourceQuery = useQuery({
    queryKey: ["resources", environment, query],
    queryFn: () => fetchResources(environment, query),
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    enabled: !!query,
  });
  return { resourceQuery };
}

export function useResourceNames(environment: string) {
  const query = useQuery({
    queryKey: ["resourceList", environment],
    queryFn: () => fetchResourceList(environment),
    staleTime: 30 * 60 * 1000,
    retry: false,
    // Keep the cached list after the last card unmounts, so leaving and
    // coming back to the page does not trigger a new download (default is 5 min)
    gcTime: 30 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of query.data ?? []) {
      const name = r.title?.nb ?? r.title?.nn ?? r.title?.en;
      if (name) map.set(r.identifier, name);
    }
    return map;
  }, [query.data]);

  return (resourceId?: string) =>
    resourceId ? names.get(extractIdFromUrn(resourceId)) : undefined;
}

export function useResourceWithPolicies(
  environment: string,
  identifier?: string
) {
  const resourceQuery = useQuery<Resource | null, Error>({
    queryKey: ["resource", environment, identifier],
    queryFn: () => fetchResourceByIdentifier(environment, identifier!),
    enabled: !!identifier,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const policyRulesQuery = useQuery<PolicyRule[], Error>({
    queryKey: ["policyRules", environment, identifier],
    queryFn: () => fetchResourcePolicyRules(environment, identifier!),
    enabled: !!identifier,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  return { resourceQuery, policyRulesQuery };
}

export function useMaskinportenDelegations(
  environment: string,
  supplierOrg?: string,
  consumerOrg?: string,
  scope?: string
) {
  return useQuery<MaskinportenDelegation[], Error>({
    queryKey: [
      "maskinportenDelegations",
      environment,
      supplierOrg,
      consumerOrg,
      scope,
    ],
    queryFn: () =>
      fetchMaskinportenDelegations(
        environment,
        supplierOrg!,
        consumerOrg!,
        scope
      ),
    enabled: !!supplierOrg && !!consumerOrg,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useDialogLookup(urn: string, environment: string) {
  return useQuery<DialogDto, Error>({
    queryKey: ["dialogLookup", environment, urn],
    queryFn: () => fetchDialogByUrn(environment, urn),
    enabled: !!urn && !!environment,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useRoleDefinitions(environment: string) {
  return useQuery<Altinn2Role[], Error>({
    queryKey: ["roleDefinitions", environment],
    queryFn: () => fetchRoleDefinitions(environment),
    staleTime: 24 * 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useNotificationLog(
  dialogId: string,
  transmissionId: string,
  environment: string
) {
  return useQuery({
    queryKey: ["notificationLog", dialogId, transmissionId, environment],
    queryFn: () => fetchNotificationLog(environment, dialogId, transmissionId),
    enabled: !!dialogId || !!transmissionId,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
}

export function useDialogDetails(dialogId: string, environment: string) {
  return useQuery<DialogDetails, Error>({
    queryKey: ["dialogDetails", environment, dialogId],
    queryFn: () => fetchDialogDetails(environment, dialogId),
    enabled: !!dialogId && !!environment,
    retry: false,
    staleTime: 2 * 60 * 1000,
    refetchOnWindowFocus: false,
    refetchOnMount: false,
  });
}

export function useDeleteDialog() {
  const queryClient = useQueryClient();

  return useMutation<
    DeleteDialogResponse,
    Error,
    { environment: string; request: DeleteDialogRequest }
  >({
    mutationFn: ({ environment, request }) =>
      deleteDialogById(environment, request),
    onSuccess: (_data, { environment, request }) => {
      queryClient.invalidateQueries({
        queryKey: ["dialogDetails", environment, request.dialogId],
        refetchType: request.hardDelete ? "none" : "active",
      });
    },
    onError: (err) => {
      toast.error(`Feil ved sletting av dialog: ${err.message}`);
    },
  });
}

export const useSendTestEmail = () => {
  return useMutation<NotificationSendResponse, Error, SendTestEmailArgs>({
    mutationFn: sendTestEmail,
    onSuccess: (data) => {
      if (data.result) {
        toast.info("E-post sendt")
      } else {
        toast.error(`Bestillingen feilet: ${data.problem?.title ?? data.statusCode}`);
      }
    },
    onError: (err) => {
      toast.error(`Feil under sending av e-post: ${err.message}`);
    },
  });
};
