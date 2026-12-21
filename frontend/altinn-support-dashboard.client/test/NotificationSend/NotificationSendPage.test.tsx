/**
 * @vitest-environment jsdom
 */
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render as rtlRender, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event/dist/cjs/setup/index.js";
import { MemoryRouter } from "react-router-dom";
import { NotificationSendPage } from "../../src/pages/NotificationSendPage";
import { useSendTestEmail, useSendTestSms } from "../../src/hooks/hooks";
import { useAuthDetails } from "../../src/hooks/azureAuthHooks";
import { useAppStore } from "../../src/stores/Appstore";

// The response summary links to the shipment search, so the page needs a router
const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

vi.mock("../../src/hooks/hooks", () => ({
  useSendTestEmail: vi.fn(),
  useSendTestSms: vi.fn(),
}));

vi.mock("../../src/hooks/azureAuthHooks", () => ({
  useAuthDetails: vi.fn(),
}));

const mockRoles = (roles: string[]) => {
  vi.mocked(useAuthDetails).mockReturnValue({
    data: { isLoggedIn: true, name: "Test User", azureAuthActive: true, roles },
    isLoading: false,
  } as unknown as ReturnType<typeof useAuthDetails>);
};

const mockHook = (mutateAsync = vi.fn(), isPending = false) => {
  vi.mocked(useSendTestEmail).mockReturnValue({
    mutateAsync,
    isPending,
  } as unknown as ReturnType<typeof useSendTestEmail>);
  return mutateAsync;
};

const mockSmsHook = (mutateAsync = vi.fn(), isPending = false) => {
  vi.mocked(useSendTestSms).mockReturnValue({
    mutateAsync,
    isPending,
  } as unknown as ReturnType<typeof useSendTestSms>);
  return mutateAsync;
};

// The recipient field is the only text input on the page
const getEmailField = () => screen.getByRole("textbox");
const getPhoneField = () => screen.getByRole("textbox");

const sendButton = () => screen.getByRole("button", { name: /Send e-post/i });
const sendSmsButton = () => screen.getByRole("button", { name: /Send SMS/i });

const switchToSms = () => userEvent.click(screen.getByText("SMS"));

beforeEach(() => {
  vi.clearAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  useAppStore.setState({ environment: "TT02" });
  // Both hooks are always called by the page
  mockHook();
  mockSmsHook();
  // SMS is Core.Internal only, so most tests run as an internal user
  mockRoles(["Dashboard.Core.Internal", "Dashboard.Core.External"]);
});

describe("NotificationSendPage", () => {
  it("should render email field, warning and a disabled button initially", () => {
    mockHook();
    render(<NotificationSendPage />);

    expect(screen.getAllByRole("textbox")).toHaveLength(1);
    expect(screen.getByText(/ekte mottaker/)).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it("should show the fixed subject and body that will be sent", () => {
    mockHook();
    render(<NotificationSendPage />);

    expect(screen.getByText("Varslingstest Altinn")).toBeInTheDocument();
    expect(screen.getByText(/Dette er en varslingstest fra Altinn/)).toBeInTheDocument();
    expect(screen.getByText(/Denne meldingen kan ikke besvares/)).toBeInTheDocument();
  });

  it("should show error and keep button disabled for invalid email", async () => {
    mockHook();
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "not-an-email");

    expect(screen.getByText("Ugyldig e-postadresse")).toBeInTheDocument();
    expect(sendButton()).toBeDisabled();
  });

  it("should enable button for valid email", async () => {
    mockHook();
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "test@example.com");

    expect(
      screen.queryByText("Ugyldig e-postadresse")
    ).not.toBeInTheDocument();
    expect(sendButton()).toBeEnabled();
  });

  it("should disable button while request is pending", async () => {
    mockHook(vi.fn(), true);
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "test@example.com");

    expect(sendButton()).toBeDisabled();
  });

  it("should call mutation with environment and trimmed email only", async () => {
    const mutateAsync = mockHook(
      vi.fn().mockResolvedValue({ statusCode: 201 })
    );
    useAppStore.setState({ environment: "PROD" });
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "  test@example.com  ");
    await userEvent.click(sendButton());

    expect(mutateAsync).toHaveBeenCalledWith({
      environment: "PROD",
      request: {
        emailAddress: "test@example.com",
        idempotencyId: expect.any(String),
      },
    });
  });

  it("should not store the email address", async () => {
    mockHook();
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "a@b.no");

    expect(localStorage.getItem("notifSendEmail")).toBeNull();
    expect(sessionStorage.getItem("notifSendEmail")).toBeNull();
  });

  it("should start with an empty email field", () => {
    mockHook();
    render(<NotificationSendPage />);

    expect(getEmailField()).toHaveValue("");
  });

  it("should show summary and store response after successful send", async () => {
    const response = {
      responseBody: "{}",
      responseHeader: "",
      requestHeader: "",
      requestBody: "{}",
      statusCode: 201,
      result: { notificationOrderId: "order-123" },
    };
    mockHook(vi.fn().mockResolvedValue(response));
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "test@example.com");
    await userEvent.click(sendButton());

    expect(await screen.findByText("E-post bestilt")).toBeInTheDocument();
    expect(screen.getByText("order-123")).toBeInTheDocument();
    expect(
      JSON.parse(sessionStorage.getItem("notifSendResponse")!)
    ).toEqual({ ...response, requestBody: "" });
  });

  it("should not store the recipient's email from requestBody in sessionStorage", async () => {
    const response = {
      responseBody: "{}",
      responseHeader: "",
      requestHeader: "",
      requestBody: JSON.stringify({
        recipientEmail: { emailAddress: "test@example.com" },
      }),
      statusCode: 201,
      result: { notificationOrderId: "order-123" },
    };
    mockHook(vi.fn().mockResolvedValue(response));
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "test@example.com");
    await userEvent.click(sendButton());

    await screen.findByText("E-post bestilt");
    const stored = sessionStorage.getItem("notifSendResponse");
    expect(stored).not.toBeNull();
    expect(stored).not.toContain("test@example.com");
  });

  it("should not throw or store a response when the request fails", async () => {
    const mutateAsync = mockHook(
      vi.fn().mockRejectedValue(new Error("Request failed (500)"))
    );
    render(<NotificationSendPage />);

    await userEvent.type(getEmailField(), "test@example.com");
    await userEvent.click(sendButton());

    expect(mutateAsync).toHaveBeenCalled();
    expect(sessionStorage.getItem("notifSendResponse")).toBeNull();
    expect(screen.queryByText("E-post bestilt")).not.toBeInTheDocument();
  });

  it("should restore previous response from sessionStorage", () => {
    mockHook();
    sessionStorage.setItem(
      "notifSendResponse",
      JSON.stringify({
        responseBody: "",
        responseHeader: "",
        requestHeader: "",
        requestBody: "",
        statusCode: 400,
        problem: { title: "Validation failed" },
      })
    );
    render(<NotificationSendPage />);

    expect(screen.getByText("Validation failed")).toBeInTheDocument();
  });

  it("should render and clear the stored response when it is not valid JSON", () => {
    mockHook();
    sessionStorage.setItem("notifSendResponse", "{not json");

    render(<NotificationSendPage />);

    expect(sendButton()).toBeInTheDocument();
    expect(sessionStorage.getItem("notifSendResponse")).toBeNull();
  });

  it("should ignore and clear a stored response with an unexpected shape", () => {
    mockHook();
    sessionStorage.setItem(
      "notifSendResponse",
      JSON.stringify({ foo: "bar", problem: { title: "Validation failed" } })
    );

    render(<NotificationSendPage />);

    expect(sendButton()).toBeInTheDocument();
    expect(screen.queryByText("Validation failed")).not.toBeInTheDocument();
    expect(sessionStorage.getItem("notifSendResponse")).toBeNull();
  });

  describe("SMS", () => {
    it("should show phone field and SMS button, and hide the message title", async () => {
      render(<NotificationSendPage />);

      await switchToSms();

      expect(screen.getByText("Mobilnummer")).toBeInTheDocument();
      expect(sendSmsButton()).toBeDisabled();
      expect(screen.queryByText("Varslingstest Altinn")).not.toBeInTheDocument();
      expect(screen.getByText(/Dette er en varslingstest fra Altinn/)).toBeInTheDocument();
      expect(screen.getByText(/SMS-en til en ekte mottaker/)).toBeInTheDocument();
    });

    // The frontend check is rough on purpose: only characters and length.
    // The backend validates with libphonenumber and returns 400 for the rest
    it.each([
      "123",
      "1234567", // fewer than 8 digits
      "abcdefgh",
      "9999-9999",
      "+47 999 abc 99",
      "47+99999999", // + only at the start
    ])(
      "should show error and keep button disabled for invalid number %s",
      async (number) => {
        render(<NotificationSendPage />);
        await switchToSms();

        await userEvent.type(getPhoneField(), number);

        expect(screen.getByText("Ugyldig mobilnummer")).toBeInTheDocument();
        expect(sendSmsButton()).toBeDisabled();
      }
    );

    it.each([
      "99999999",
      "999 99 999",
      "99 999 999",
      "+4799999999",
      "004799999999",
      "4799999999",
      "+46701234567",
      "+4712345678", // invalid, but the backend decides that
    ])(
      "should enable button for valid number %s",
      async (number) => {
        render(<NotificationSendPage />);
        await switchToSms();

        await userEvent.type(getPhoneField(), number);

        expect(screen.queryByText("Ugyldig mobilnummer")).not.toBeInTheDocument();
        expect(sendSmsButton()).toBeEnabled();
      }
    );

    it("should disable the channel toggle while a send is pending", () => {
      mockHook(vi.fn(), true);
      render(<NotificationSendPage />);

      expect(screen.getByRole("radio", { name: "SMS" })).toBeDisabled();
      expect(screen.getByRole("radio", { name: "E-post" })).toBeDisabled();
    });

    it("should enable the channel toggle when no send is pending", () => {
      render(<NotificationSendPage />);

      expect(screen.getByRole("radio", { name: "SMS" })).toBeEnabled();
      expect(screen.getByRole("radio", { name: "E-post" })).toBeEnabled();
    });

    it("should open on SMS with its stored response when SMS was the last channel", () => {
      sessionStorage.setItem("notifSendChannel", "sms");
      sessionStorage.setItem(
        "notifSendSmsResponse",
        JSON.stringify({ statusCode: 400, problem: { title: "SMS problem" } })
      );
      render(<NotificationSendPage />);

      expect(screen.getByText("Mobilnummer")).toBeInTheDocument();
      expect(screen.getByText("SMS problem")).toBeInTheDocument();
    });

    it("should remember the selected channel", async () => {
      render(<NotificationSendPage />);

      await switchToSms();

      expect(sessionStorage.getItem("notifSendChannel")).toBe("sms");
    });

    it("should fall back to email when the stored channel is not valid", () => {
      sessionStorage.setItem("notifSendChannel", "fax");
      render(<NotificationSendPage />);

      expect(screen.getByText("E-postadresse")).toBeInTheDocument();
    });

    it("should clear the input when switching channel", async () => {
      render(<NotificationSendPage />);

      await userEvent.type(getEmailField(), "test@example.com");
      await switchToSms();

      expect(getPhoneField()).toHaveValue("");
    });

    it("should call the SMS mutation with environment and trimmed phone number only", async () => {
      const emailMutate = mockHook();
      const smsMutate = mockSmsHook(vi.fn().mockResolvedValue({ statusCode: 201 }));
      useAppStore.setState({ environment: "PROD" });
      render(<NotificationSendPage />);
      await switchToSms();

      await userEvent.type(getPhoneField(), "  99999999  ");
      await userEvent.click(sendSmsButton());

      expect(smsMutate).toHaveBeenCalledWith({
        environment: "PROD",
        request: {
          phoneNumber: "99999999",
          idempotencyId: expect.any(String),
        },
      });
      expect(emailMutate).not.toHaveBeenCalled();
    });

    it("should show SMS summary and store the response under its own key without requestBody", async () => {
      const response = {
        responseBody: "{}",
        responseHeader: "",
        requestHeader: "",
        requestBody: JSON.stringify({ recipientSms: { phoneNumber: "+4799999999" } }),
        statusCode: 201,
        result: { notificationOrderId: "order-sms" },
      };
      mockSmsHook(vi.fn().mockResolvedValue(response));
      render(<NotificationSendPage />);
      await switchToSms();

      await userEvent.type(getPhoneField(), "99999999");
      await userEvent.click(sendSmsButton());

      expect(await screen.findByText("SMS bestilt")).toBeInTheDocument();
      const stored = sessionStorage.getItem("notifSendSmsResponse");
      expect(stored).not.toBeNull();
      expect(stored).not.toContain("99999999");
      expect(sessionStorage.getItem("notifSendResponse")).toBeNull();
    });

    it("should show each channel's own stored response when switching", async () => {
      sessionStorage.setItem(
        "notifSendResponse",
        JSON.stringify({ statusCode: 400, problem: { title: "Email problem" } })
      );
      sessionStorage.setItem(
        "notifSendSmsResponse",
        JSON.stringify({ statusCode: 400, problem: { title: "SMS problem" } })
      );
      render(<NotificationSendPage />);

      expect(screen.getByText("Email problem")).toBeInTheDocument();

      await switchToSms();

      expect(screen.getByText("SMS problem")).toBeInTheDocument();
      expect(screen.queryByText("Email problem")).not.toBeInTheDocument();
    });
  });

  it("should not offer SMS while the roles are loading", () => {
    vi.mocked(useAuthDetails).mockReturnValue({
      data: undefined,
      isLoading: true,
    } as unknown as ReturnType<typeof useAuthDetails>);
    sessionStorage.setItem("notifSendChannel", "sms");
    render(<NotificationSendPage />);

    expect(screen.queryByRole("radio", { name: "SMS" })).not.toBeInTheDocument();
    expect(screen.getByText("E-postadresse")).toBeInTheDocument();
  });

  describe("without Core.Internal", () => {
    beforeEach(() => {
      mockRoles(["Dashboard.Core.External"]);
    });

    it("should not offer SMS", () => {
      render(<NotificationSendPage />);

      expect(screen.queryByRole("radio", { name: "SMS" })).not.toBeInTheDocument();
      expect(screen.getByText("E-postadresse")).toBeInTheDocument();
    });

    it("should fall back to email when SMS was the last channel, without showing the SMS response", () => {
      sessionStorage.setItem("notifSendChannel", "sms");
      sessionStorage.setItem(
        "notifSendSmsResponse",
        JSON.stringify({ statusCode: 400, problem: { title: "SMS problem" } })
      );
      render(<NotificationSendPage />);

      expect(screen.getByText("E-postadresse")).toBeInTheDocument();
      expect(screen.queryByText("SMS problem")).not.toBeInTheDocument();
    });

    it("should send email, not SMS, when SMS was the last channel", async () => {
      const emailMutate = mockHook(vi.fn().mockResolvedValue({ statusCode: 201 }));
      const smsMutate = mockSmsHook();
      sessionStorage.setItem("notifSendChannel", "sms");
      render(<NotificationSendPage />);

      await userEvent.type(getEmailField(), "test@example.com");
      await userEvent.click(sendButton());

      expect(emailMutate).toHaveBeenCalled();
      expect(smsMutate).not.toHaveBeenCalled();
    });
  });
});
