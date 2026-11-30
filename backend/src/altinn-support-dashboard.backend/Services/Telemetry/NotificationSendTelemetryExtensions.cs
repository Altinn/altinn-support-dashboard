using altinn_support_dashboard.Server.Services.Interfaces;
using Models.notifications;

namespace altinn_support_dashboard.Server.Services;

public static class NotificationSendTelemetryExtensions
{
    private const string FeatureArea = "notifications";

    public static void TrackTestEmailSent(this ITelemetryService telemetry, NotificationSendResponse response, string sendersReference, string userId, string environment) =>
        telemetry.TrackTestNotificationSent("testEmail", response, sendersReference, userId, environment);

    public static void TrackTestEmailFailed(this ITelemetryService telemetry, Exception exception, string sendersReference, string userId, string environment) =>
        telemetry.TrackTestNotificationFailed("testEmail", exception, sendersReference, userId, environment);

    // The recipient (email or phone number) is intentionally not logged.
    // Successful sends can be traced to the recipient via shipmentId.
    public static void TrackTestNotificationSent(this ITelemetryService telemetry, string eventName, NotificationSendResponse response, string sendersReference, string userId, string environment)
    {
        var extra = new Dictionary<string, string>
        {
            { "sendersReference", sendersReference },
            { "statusCode", ((int)response.StatusCode).ToString() },
            { "success", (response.Result != null).ToString() }
        };

        if (response.Result != null)
        {
            extra["notificationOrderId"] = response.Result.NotificationOrderId.ToString();
            if (response.Result.Notification != null)
            {
                extra["shipmentId"] = response.Result.Notification.ShipmentId.ToString();
            }
        }

        telemetry.TrackSend(FeatureArea, eventName, userId, environment, extra);
    }

    // Failed send log
    public static void TrackTestNotificationFailed(this ITelemetryService telemetry, string eventName, Exception exception, string sendersReference, string userId, string environment)
    {
        var extra = new Dictionary<string, string>
        {
            { "sendersReference", sendersReference },
            { "success", false.ToString() },
            { "errorType", exception.GetType().Name }
        };

        // Our own validation messages contain no personal data, so they are safe to log
        if (exception is BadRequestException)
        {
            extra["reason"] = exception.Message;
        }

        if (exception is TaskCanceledException)
        {
            extra["outcomeUnknown"] = true.ToString();
        }

        telemetry.TrackSend(FeatureArea, eventName, userId, environment, extra);
    }
}
