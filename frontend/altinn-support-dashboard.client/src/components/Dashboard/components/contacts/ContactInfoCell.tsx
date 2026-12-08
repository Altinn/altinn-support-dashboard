import { useDashboardStore } from "../../../../stores/DashboardStore";
import { Tooltip, Label } from "@digdir/designsystemet-react";
import { formatDate, isOlderThanMonths, OUTDATED_CONTACT_MONTHS} from "../../utils/dateUtils";
import classes from "../../styles/ContactInfoCell.module.css";

interface ContactInfoCellProps {
  contact?: string;
  contactLastChanged?: string;
}


const ContactInfoCell: React.FC<ContactInfoCellProps> = ({
  contact,
  contactLastChanged,
}) => {
  const userInput = useDashboardStore((s) => s.query.replace(/\s/g, ""));

  //outlines if searchquery is part of the cell
  const isBold =
    !!contact &&
    userInput.length > 0 &&
    contact.replace(/\s/g, "").toLowerCase().includes(userInput.toLowerCase());

    const isOutdated = isOlderThanMonths(contactLastChanged, OUTDATED_CONTACT_MONTHS);

    const tooltipText = isOutdated
      ? `Dato endret: ${formatDate(contactLastChanged!)} (over ${OUTDATED_CONTACT_MONTHS} måneder siden)`
      : `Dato endret: ${formatDate(contactLastChanged!)}`;

  return (
    <div>
      {contactLastChanged && (
        <Tooltip content={tooltipText}>
          <Label 
            data-weight={isBold ? "semibold" : "regular"}
            className={[isBold && classes.bold, isOutdated && classes.outdated]
              .filter(Boolean)
              .join(" ")}
          >
            {contact || ""}
          </Label>
        </Tooltip>
      )}
    </div>
  );
};

export default ContactInfoCell;
