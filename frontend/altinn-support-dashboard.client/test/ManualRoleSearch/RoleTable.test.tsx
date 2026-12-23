import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import "@testing-library/jest-dom/vitest";
import RoleTable from "../../src/components/ManualRoleSearch/RoleTable";
import { RolesAndRights } from "../../src/models/rolesModels";

const mockRoleQuery: { isLoading: boolean; data?: RolesAndRights } = {
  isLoading: false,
  data: undefined,
};

vi.mock("../../src/hooks/hooks", () => ({
  useRoles: () => mockRoleQuery,
}));

vi.mock("../../src/stores/Appstore", () => ({
  useAppStore: (selector: (state: { environment: string }) => unknown) =>
    selector({ environment: "TT02" }),
}));

const makeRoles = (overrides?: Partial<RolesAndRights>): RolesAndRights => ({
  name: "Test AS",
  organizationnumber: "123456789",
  ...overrides,
});

const search = async (term: string) => {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Søk etter rolle"), term);
};

describe("RoleTable", () => {
  beforeEach(() => {
    mockRoleQuery.isLoading = false;
    mockRoleQuery.data = undefined;
  });

  it("should find a role stored with double spaces when searching with a single space", async () => {
    mockRoleQuery.data = makeRoles({
      authorizedResourceDetails: [
        { identifier: "svv-brev-3", name: "Brev fra Statens vegvesen sikkerhetsnivå  3" },
        { identifier: "svv-brev-4", name: "Brev fra Statens vegvesen sikkerhetsnivå  4" },
      ],
    });
    render(<RoleTable subject="01010112345" reportee="123456789" />);

    await search("sikkerhetsnivå 3");

    expect(screen.getByText(/sikkerhetsnivå\s+3/)).toBeInTheDocument();
    expect(screen.queryByText(/sikkerhetsnivå\s+4/)).not.toBeInTheDocument();
  });

  it("should show the resource code under the name", () => {
    mockRoleQuery.data = makeRoles({
      authorizedResourceDetails: [
        { identifier: "ksdigi-svarut-post", name: "Lese post fra SvarUt" },
      ],
    });
    render(<RoleTable subject="01010112345" reportee="123456789" />);

    expect(screen.getByText("Lese post fra SvarUt")).toBeInTheDocument();
    expect(screen.getByText("ksdigi-svarut-post")).toBeInTheDocument();
  });

  it("should find a resource by its code when the name does not match", async () => {
    mockRoleQuery.data = makeRoles({
      authorizedResourceDetails: [
        { identifier: "a2-svv-brev", name: "Brev" },
        { identifier: "ksdigi-svarut-post", name: "Lese post fra SvarUt" },
      ],
    });
    render(<RoleTable subject="01010112345" reportee="123456789" />);

    await search("a2");

    expect(screen.getByText("Brev")).toBeInTheDocument();
    expect(screen.queryByText("Lese post fra SvarUt")).not.toBeInTheDocument();
  });

  it("should show the identifier when the resource name is missing", () => {
    mockRoleQuery.data = makeRoles({
      authorizedResourceDetails: [{ identifier: "unknown-resource", name: null }],
    });
    render(<RoleTable subject="01010112345" reportee="123456789" />);

    expect(screen.getAllByText("unknown-resource")).toHaveLength(1);
  });

  it("should find a resource without a name by its identifier", async () => {
    mockRoleQuery.data = makeRoles({
      authorizedResourceDetails: [
        { identifier: "unknown-resource", name: null },
        { identifier: "ksdigi-svarut-post", name: "Lese post fra SvarUt" },
      ],
    });
    render(<RoleTable subject="01010112345" reportee="123456789" />);

    await search("unknown");

    expect(screen.getByText("unknown-resource")).toBeInTheDocument();
    expect(screen.queryByText("Lese post fra SvarUt")).not.toBeInTheDocument();
  });
});
