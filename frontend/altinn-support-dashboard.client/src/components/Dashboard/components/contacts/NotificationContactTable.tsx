import React from "react";
import { formatDate, isOlderThanMonths, OUTDATED_CONTACT_MONTHS } from "../../utils/dateUtils";
import NotificationContactCell from "./NotificationContactCell";
import { Table, Paragraph } from "@digdir/designsystemet-react";
import styles from "../../styles/NotificationContactTable.module.css";
import { NotificationAdresses } from "../../../../models/models";

interface ContactFieldTableProps {
  title: string;
  field: keyof NotificationAdresses;
  changedField: keyof NotificationAdresses;
  contacts: NotificationAdresses[];
}

const NotificationContactTable: React.FC<ContactFieldTableProps> = ({
  title,
  field,
  changedField,
  contacts,
}) => {
  const filteredContacts =
    contacts?.filter((contacts) => contacts[field]) || [];
  return (
    <div className={styles["container"]}>
      <Table border className={styles["table"]}>
        <Table.Head>
          <Table.Row>
            <Table.HeaderCell className={styles.tableCell}>
              {title}
            </Table.HeaderCell>
            <Table.HeaderCell className={styles.tableCell}>
              {"Endret " + title.toLowerCase()}
            </Table.HeaderCell>
          </Table.Row>
        </Table.Head>
        <Table.Body>
          {filteredContacts && filteredContacts.length > 0 ? (
            filteredContacts.map((contact, index) => {
              const changed = contact[changedField] as string;
              const isOutdated = isOlderThanMonths(changed, OUTDATED_CONTACT_MONTHS);

              return (
                <Table.Row key={index}>
                  <NotificationContactCell
                    contact={contact}
                    field={field}
                    isOutdated={isOutdated}
                  />
                  <Table.Cell
                    className={`${styles.cellText} ${isOutdated ? styles.outdated : ""}`}
                  >
                    {formatDate(changed)}
                  </Table.Cell>
                </Table.Row>
              );
            })
          ) : (
            <Table.Row>
              <Table.Cell colSpan={2}>
                <Paragraph className={styles["cellText"]}> {"\0"} </Paragraph>
              </Table.Cell>
            </Table.Row>
          )}
        </Table.Body>
      </Table>
    </div>
  );
};

export default NotificationContactTable;
