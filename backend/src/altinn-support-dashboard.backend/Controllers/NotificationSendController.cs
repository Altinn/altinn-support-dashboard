using altinn_support_dashboard.Server.Services;
using altinn_support_dashboard.Server.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;
using Models.notifications;
using Security;

namespace AltinnSupportDashboard.Controllers;

/// <summary>
/// Send test notifications (instant email and SMS)
/// </summary>
[ApiController]
[Route("api/{environmentName}/notification-send")]
[Authorize(AzurePolicies.Authenticated)]
[Authorize(AzureRoles.CoreExternal)]
[Authorize(AzurePolicies.EnvironmentAccess)]
public class NotificationSendController : ControllerBase
{
    private readonly INotificationSendService _service;
    private readonly ITelemetryService _telemetryService;

    public NotificationSendController(INotificationSendService service, ITelemetryService telemetryService)
    {
        _service = service;
        _telemetryService = telemetryService;
    }

    private string CurrentUserId => User.Identity?.Name ?? "unknown";

    [HttpPost("email")]
    [EnableRateLimiting(RateLimitPolicies.NotificationSend)]
    public Task<IActionResult> SendTestEmail([FromRoute] string environmentName, [FromBody] NotificationSendRequest request) =>
        SendTest(environmentName, request.IdempotencyId, "testEmail", "e-posten",
            (idempotencyId, sendersReference) => _service.SendTestEmail(request, environmentName, idempotencyId, sendersReference));

    [HttpPost("sms")]
    // SMS costs money and uses up quota, so it's for Core.Internal only for now. Email keeps the class-level access
    [Authorize(AzureRoles.CoreInternal)]
    [EnableRateLimiting(RateLimitPolicies.NotificationSend)]
    public Task<IActionResult> SendTestSms([FromRoute] string environmentName, [FromBody] NotificationSendSmsRequest request) =>
        SendTest(environmentName, request.IdempotencyId, "testSms", "SMS-en",
            (idempotencyId, sendersReference) => _service.SendTestSms(request, environmentName, idempotencyId, sendersReference));

    private async Task<IActionResult> SendTest(
        string environmentName,
        string? requestedIdempotencyId,
        string eventName,
        string messageName,
        Func<string, string, Task<NotificationSendResponse>> send)
    {
        var idempotencyId = ResolveIdempotencyId(requestedIdempotencyId);
        // Generated here so both success and failure events can be traced to the order in Altinn,
        // even when we never get a response (e.g. timeout)
        var sendersReference = $"asd-test-{idempotencyId}";

        NotificationSendResponse response;
        try
        {
            response = await send(idempotencyId, sendersReference);
        }
        catch (Exception ex)
        {
            _telemetryService.TrackTestNotificationFailed(eventName, ex, sendersReference, CurrentUserId, environmentName);

            // Timeout or dropped connection: Altinn may have already accepted the order
            // Retrying is safe because the frontend sends the same key again
            if (ex is TaskCanceledException or HttpRequestException)
            {
                return StatusCode(StatusCodes.Status504GatewayTimeout, new
                {
                    message = $"Vi fikk ikke bekreftet at {messageName} ble sendt. Det er trygt å prøve igjen."
                });
            }
            throw;
        }

        _telemetryService.TrackTestNotificationSent(eventName, response, sendersReference, CurrentUserId, environmentName);
        return Ok(response);
    }

    // Falls back to a new key if the frontend didn't send one
    private static string ResolveIdempotencyId(string? value)
    {
        if (string.IsNullOrWhiteSpace(value))
        {
            return Guid.NewGuid().ToString();
        }

        if (!Guid.TryParse(value, out var id))
        {
            throw new BadRequestException("IdempotencyId must be a GUID");
        }

        return id.ToString();
    }
}
