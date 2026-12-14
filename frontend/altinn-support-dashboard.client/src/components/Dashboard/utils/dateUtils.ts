export const formatDate = (dateString: string): string => {
  if (!dateString || dateString.startsWith("0001-01-01")) {
    return "-";
  }
  const date = new Date(dateString);
  return date.toLocaleString("no-NO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export const isOlderThanMonths = (
  dateString: string | undefined,
  months: number
): boolean => {
  if (!dateString || dateString.startsWith("0001-01-01")) {
    return false;
  }
  const changed = new Date(dateString);
  if (isNaN(changed.getTime())) {
    return false;
  }

  const today = new Date();
  const targetMonth = today.getMonth() - months;
  const lastDayOfTargetMonth = new Date(
    today.getFullYear(),
    targetMonth + 1,
    0
  ).getDate();

  // Same calendar day, `months` months back (clamped to month end), at midnight
  const threshold = new Date(
    today.getFullYear(),
    targetMonth,
    Math.min(today.getDate(), lastDayOfTargetMonth)
  );

  const changedDay = new Date(
    changed.getFullYear(),
    changed.getMonth(),
    changed.getDate()
  );

  return changedDay < threshold;
};

export const OUTDATED_CONTACT_MONTHS = 18;
