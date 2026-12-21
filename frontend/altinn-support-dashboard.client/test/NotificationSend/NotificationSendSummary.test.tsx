/**
 * @vitest-environment jsdom
 */
import { describe, expect, it } from "vitest";
import { render as rtlRender, screen } from "@testing-library/react";
import { userEvent } from "@testing-library/user-event/dist/cjs/setup/index.js";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import NotificationSendSummary from "../../src/components/NotificationSend/NotificationSendSummary";
import { NotificationSendResponse } from "../../src/models/notificationSendModels";

// The shipment ID is a router link, so the summary needs a router
const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: MemoryRouter });

const baseResponse: NotificationSendResponse = {
  responseBody: "",
  responseHeader: "",
  requestHeader: "",
  requestBody: "",
  statusCode: 201,
};

describe("NotificationSendSummary", () => {
  it("should render order and shipment details on success", () => {
    render(
      <NotificationSendSummary
        response={{
          ...baseResponse,
          result: {
            notificationOrderId: "order-123",
            notification: {
              shipmentId: "shipment-456",
              sendersReference: "ref-789",
            },
          },
        }}
      />
    );

    expect(screen.getByText("E-post bestilt")).toBeInTheDocument();
    expect(screen.getByText("order-123")).toBeInTheDocument();
    expect(screen.getByText("shipment-456")).toBeInTheDocument();
    expect(screen.getByText(/ref-789/)).toBeInTheDocument();
  });

  it("should link the shipment ID to the shipment search with the ID as navigation state", async () => {
    const NotificationSearchProbe = () => {
      const location = useLocation();
      return <p>search state: {JSON.stringify(location.state)}</p>;
    };

    rtlRender(
      <MemoryRouter initialEntries={["/notification-send"]}>
        <Routes>
          <Route
            path="/notification-send"
            element={
              <NotificationSendSummary
                response={{
                  ...baseResponse,
                  result: {
                    notificationOrderId: "order-123",
                    notification: { shipmentId: "shipment-456" },
                  },
                }}
              />
            }
          />
          <Route path="/notification" element={<NotificationSearchProbe />} />
        </Routes>
      </MemoryRouter>
    );

    const link = screen.getByRole("link", { name: "shipment-456" });
    expect(link).toHaveAttribute("href", "/notification");

    await userEvent.click(link);

    expect(
      screen.getByText('search state: {"shipmentId":"shipment-456"}')
    ).toBeInTheDocument();
  });

  it("should use the given success title", () => {
    render(
      <NotificationSendSummary
        response={{
          ...baseResponse,
          result: { notificationOrderId: "order-123" },
        }}
        successTitle="SMS bestilt"
      />
    );

    expect(screen.getByText("SMS bestilt")).toBeInTheDocument();
    expect(screen.queryByText("E-post bestilt")).not.toBeInTheDocument();
  });

  it("should not render shipment when notification is missing", () => {
    render(
      <NotificationSendSummary
        response={{
          ...baseResponse,
          result: { notificationOrderId: "order-123" },
        }}
      />
    );

    expect(screen.getByText("order-123")).toBeInTheDocument();
    expect(screen.queryByText(/Shipment-ID/)).not.toBeInTheDocument();
  });

  it("should render problem title, status, detail and field errors", () => {
    render(
      <NotificationSendSummary
        response={{
          ...baseResponse,
          statusCode: 400,
          problem: {
            title: "Validation failed",
            status: 400,
            detail: "Invalid request",
            errors: {
              "RecipientEmail.EmailAddress": ["Invalid format", "Too long"],
            },
          },
        }}
      />
    );

    expect(
      screen.getByRole("heading", { name: /Validation failed/ })
    ).toHaveTextContent("400");
    expect(screen.getByText("Invalid request")).toBeInTheDocument();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText(/Invalid format/)).toBeInTheDocument();
    expect(screen.getByText(/Too long/)).toBeInTheDocument();
  });

  it("should fall back to default title when problem has no title", () => {
    render(
      <NotificationSendSummary
        response={{ ...baseResponse, statusCode: 500, problem: {} }}
      />
    );

    expect(screen.getByText("Bestilling feilet")).toBeInTheDocument();
  });

  it("should render nothing when there is neither result nor problem", () => {
    const { container } = render(
      <NotificationSendSummary response={baseResponse} />
    );

    expect(container).toBeEmptyDOMElement();
  });
});
