type StatusColor = "info" | "success" | "warning" | "danger";

export const colorMap: Record<string, StatusColor> = {
  registered: "info",
  processing: "info",
  completed: "success",
  sendconditionnotmet: "danger",
  cancelled: "danger",
  processed: "warning",
  new: "info",
  sending: "info",
  sent: "success",
  succeeded: "success",
  accepted: "warning",
  delivered: "success",
};

export const getStatusColor = (status?: string | null): StatusColor => {
  const key =status?.toLowerCase() ?? "";
  if (key.startsWith("failed")) return "danger";
  return colorMap[key] ?? "info";
}