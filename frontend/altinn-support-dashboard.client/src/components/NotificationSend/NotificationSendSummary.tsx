import { Alert, Heading, Paragraph } from "@digdir/designsystemet-react";
import { NotificationSendResponse } from "../../models/notificationSendModels"
import { EntityLink } from "../EntityLink";

type NotificationSendSummaryProps = {
    response: NotificationSendResponse;
    successTitle?: string;
};

const NotificationSendSummary: React.FC<NotificationSendSummaryProps> = ({
    response,
    successTitle = "E-post bestilt",
}) => {
    const { result, problem } = response;

    if (result) {
        return(
            <Alert data-color="success">
                <Heading level={2} data-size="xs">
                    {successTitle}
                </Heading>
                <Paragraph>
                    Ordre-ID: <code>{result.notificationOrderId}</code>
                </Paragraph>
                {result.notification && (
                    <>
                        <Paragraph>
                            Shipment-ID:{" "}
                            <EntityLink
                                to="/notification"
                                state={{ shipmentId: result.notification.shipmentId }}
                            >
                                <code>{result.notification.shipmentId}</code>
                            </EntityLink>
                        </Paragraph>
                        {result.notification.sendersReference && (
                            <Paragraph>
                                Senders reference: {result.notification.sendersReference}
                            </Paragraph>
                        )}
                    </>
                )}
            </Alert>
        );
    }

    if (problem) {
        return (
            <Alert data-color="danger">
                <Heading level={2} data-size="xs">
                    {problem.title ?? "Bestilling feilet"}
                    {problem.status ? `(${problem.status})` : ""}
                </Heading>
                {problem.detail && <Paragraph>{problem.detail}</Paragraph>}
                {problem.errors && (
                    <ul>
                        {Object.entries(problem.errors).flatMap(([field, messages]) =>
                            messages.map((msg, i) => (
                                <li key={`${field}-${i}`}>
                                    <strong>{field}:</strong> {msg}
                                </li>
                            ))      
                        )}
                    </ul>
                )}
            </Alert>
        );
    }

    return null;
}

export  default NotificationSendSummary;