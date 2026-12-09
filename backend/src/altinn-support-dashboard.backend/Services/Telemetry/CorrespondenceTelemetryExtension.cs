using altinn_support_dashboard.Server.Models.correspondence;
using altinn_support_dashboard.Server.Services.Interfaces;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using altinn_support_dashboard.Server.Utils;

namespace altinn_support_dashboard.Server.Services;

public static class CorrespondenceTelemetryExtensions
{
    private const string FeatureArea = "correspondence";
    private const string Environment = "TT02";

    public static void TrackCorrespondenceSent(this ITelemetryService telemetry, CorrespondenceUploadRequest request, CorrespondenceResponse response, string userId)
    {
        var extra = BuildRequestProperties(request);
        var statusCode = (int)response.StatusCode;
        extra["statusCode"] = statusCode.ToString();
        extra["success"] = (statusCode is >= 200 and < 300).ToString();

        var ids = ExtractCorrespondenceIds(response.ResponseBody);
        if (ids.Count > 0)
        {
            extra["correspondenceIds"] = string.Join(",", ids);
        }

        telemetry.TrackSend(FeatureArea, "correspondence", userId, Environment, extra);
    }

    public static void TrackCorrespondenceFailed(this ITelemetryService telemetry,  CorrespondenceUploadRequest request, Exception exception, string userId)
    {
        var extra = BuildRequestProperties(request);
        extra["success"] = false.ToString();
        extra["errorType"] = exception.GetType().Name;
        // exception.Message is intentionally not logged: the recipient validation
        // error echoes the full recipient URN, which can contain an SSN

        if (exception is TaskCanceledException)
        {
            extra["outcomeUnknown"] = true.ToString();
        }

        telemetry.TrackSend(FeatureArea, "correspondence", userId, Environment, extra);
    }

    // The recipient URN can contain a SNN, so only its type and a SHA-256 hash are logged
    private static Dictionary<string, string> BuildRequestProperties(CorrespondenceUploadRequest request)
    {
        var extra = new Dictionary<string, string>
        {
          { "resourceType", request.Correspondence.ResourceType },
          { "attachmentCount", (request.AttachmentData?.Count ?? 0).ToString() },
          { "existingAttachmentCount", (request.ExistingAttachments?.Count ?? 0).ToString()}
        };

        if (request.Recipients is [var recipient])
        {
            extra["recipientType"] = GetRecipientType(recipient);
            extra["recipientHash"] = Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(recipient)));
        }

        return extra;
    }

    private static string GetRecipientType(string urn) => urn switch
    {
        _ when ValidationService.IsValidPersonRecipientUrn(urn) => "person",
        _ when ValidationService.IsValidOrganizationRecipientUrn(urn) => "organization",
        _ when ValidationService.IsValidSelfIdentifiedRecipientUrn(urn) || ValidationService.IsValidLegacySelfIdentifiedRecipientUrn(urn) => "selfIdentified",
        _ => "invalid"
    };

    // Altinn return { "correspondences": [ { "correspondenceId": "..." } ], ... }
    private static List<string> ExtractCorrespondenceIds(string? body)
    {
        var ids = new List<string>();
        if (string.IsNullOrWhiteSpace(body)) return ids;

        try
        {
            using var doc = JsonDocument.Parse(body);
            if (doc.RootElement.ValueKind == JsonValueKind.Object
                && doc.RootElement.TryGetProperty("correspondences", out var list)
                && list.ValueKind == JsonValueKind.Array)
            {
                foreach (var item in list.EnumerateArray())
                {
                    if (item.TryGetProperty("correspondenceId", out var id) && id.GetString() is { } value)
                    {
                        ids.Add(value);
                    }
                }
            }
        } catch (JsonException)
        {
            // Error bodies aren't always JSON; the status code is still logged
        }

        return ids;
    }
}