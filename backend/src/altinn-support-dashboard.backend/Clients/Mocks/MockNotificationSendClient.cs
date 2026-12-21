using System.Net;
using System.Text.Json;
using Models.notifications;

public class MockNotificationSendClient(NotificationSendClient inner) : INotificationSendClient
{
    private static readonly JsonSerializerOptions _json = new() { PropertyNamingPolicy = JsonNamingPolicy.CamelCase };

    public Task<NotificationSendResponse> SendInstantEmail(InstantEmailOrderRequest order, string environmentName) =>
        MockUtils.IsMock(environmentName)
            ? Task.FromResult(FakeSuccess(order, order.SendersReference))
            : inner.SendInstantEmail(order, environmentName);

    public Task<NotificationSendResponse> SendInstantSms(InstantSmsOrderRequest order, string environmentName) =>
        MockUtils.IsMock(environmentName)
            ? Task.FromResult(FakeSuccess(order, order.SendersReference))
            : inner.SendInstantSms(order, environmentName);

    // Fake success: nothing is sent in mock mode
    private static NotificationSendResponse FakeSuccess<TOrder>(TOrder order, string sendersReference)
    {
        var result = new InstantOrderResult
        {
            NotificationOrderId = Guid.NewGuid(),
            Notification = new InstantNotificationShipment
            {
                ShipmentId = Guid.NewGuid(),
                SendersReference = sendersReference
            }
        };

        return new NotificationSendResponse
        {
            StatusCode = HttpStatusCode.Created,
            ResponseBody = JsonSerializer.Serialize(result, _json),
            ResponseHeader = "",
            RequestHeader = "Content-Type: application/json",
            RequestBody = JsonSerializer.Serialize(order, _json),
            Result = result
        };
    }
}
