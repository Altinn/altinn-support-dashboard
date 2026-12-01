import { Alert, Card, Paragraph, Table } from "@digdir/designsystemet-react";
import { NotificationShipmentResponse } from "../../../models/notificationModels";
import styles from "./NotificationShipmentCard.module.css";
import { colorMap } from "../notificationColorMap";
import { EntityLink } from "../../EntityLink";
import { LinkButton } from "../../LinkButton";
import { getOrgName } from "../../../utils/orgCode";
import { useAppStore } from "../../../stores/Appstore";
import { useResourceNames } from "../../../hooks/hooks";

type NotificationShipemntCardProps = {
  shipment: NotificationShipmentResponse;
  selectedResults?: string[];
  selectedChannels?: string[];
  onShipmentIdClick?: (shipmentId: string) => void;
};

const NotificationShipmentCard: React.FC<NotificationShipemntCardProps> = ({
  shipment,
  selectedResults = [],
  selectedChannels = [],
  onShipmentIdClick,
}) => {
  const environment = useAppStore((s) => s.environment);
  const getResourceName = useResourceNames(environment);
  const resourceName = getResourceName(shipment.resourceId);

  const deliveryAttempts = (shipment.deliveryAttempts ?? []).filter(
    (attempt) =>
      (selectedResults.length === 0 ||
        (attempt.result && selectedResults.includes(attempt.result))) &&
      (selectedChannels.length === 0 ||
        (attempt.channel && selectedChannels.includes(attempt.channel)))
  );
  return (
    <Card data-color="neutral" className={styles.card}>
      <Paragraph className={styles.paragraph}>
        <strong>Shipment Id:</strong>{" "}
        {onShipmentIdClick ? (
          <LinkButton onClick={() => onShipmentIdClick(shipment.shipmentId)}>
            {shipment.shipmentId}
          </LinkButton>
        ) : (
          shipment.shipmentId
        )}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Creator name:</strong> {getOrgName(shipment.creatorName)}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Senders reference:</strong> {shipment.sendersReference}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Resource:</strong>{" "}
        {shipment.resourceId && (
          <>
            <EntityLink
              to="/resourcesearch"
              state={{ resourceId: shipment.resourceId }}
            >
              {resourceName ?? shipment.resourceId}
            </EntityLink>
            {resourceName && (
              <span style={{ color: "var(--ds-color-text-subtle)" }}>
                {" "}
                {shipment.resourceId}
              </span>
            )}
          </>
        )}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Requested send time:</strong>{" "}
        {new Date(shipment.requestedSendTime).toLocaleString("nb-NO")}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Notification channel:</strong> {shipment.notificationChannel}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Notification type: </strong> {shipment.notificationType}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Dialog-ID:</strong> {shipment.dialogId}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Transmission-ID:</strong> {shipment.transmissionId}
      </Paragraph>
      <Paragraph className={styles.paragraph}>
        <strong>Sender address:</strong> {shipment.senderAddress}
      </Paragraph>

      <Table data-size="sm" data-color="neutral" border>
        <Table.Head>
          <Table.Row>
            <Table.HeaderCell>Channel</Table.HeaderCell>
            <Table.HeaderCell>Recipient</Table.HeaderCell>
            <Table.HeaderCell>Address</Table.HeaderCell>
            <Table.HeaderCell>Result</Table.HeaderCell>
            <Table.HeaderCell>Time</Table.HeaderCell>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {deliveryAttempts.map((attempt, index) => (
            <Table.Row key={index}>
              <Table.Cell>
                {attempt.channel === "email" ? "E-post" : "SMS"}
              </Table.Cell>
              <Table.Cell>
                {attempt.organizationNumber ??
                  attempt.displayedNationalIdentityNumber}
              </Table.Cell>
              <Table.Cell>
                {attempt.emailAddress ?? attempt.mobileNumber}
              </Table.Cell>
              <Table.Cell>
                <Alert
                  data-color={
                    colorMap[attempt?.result?.toLowerCase() ?? ""] ?? "info"
                  }
                  data-size="sm"
                >
                  {attempt?.result}
                </Alert>
              </Table.Cell>
              <Table.Cell>
                {attempt?.resultTime
                  ? new Date(attempt.resultTime).toLocaleString("nb-NO")
                  : ""}
              </Table.Cell>
            </Table.Row>
          ))}
        </Table.Body>
      </Table>
    </Card>
  );
};

export default NotificationShipmentCard;
