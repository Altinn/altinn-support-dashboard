using Models.notifications;

public interface INotificationSendService
{
    Task<NotificationSendResponse> SendTestEmail(NotificationSendRequest request, string environmentName, string idempotencyId, string sendersReference);
    Task<NotificationSendResponse> SendTestSms(NotificationSendSmsRequest request, string environmentName, string idempotencyId, string sendersReference);
}