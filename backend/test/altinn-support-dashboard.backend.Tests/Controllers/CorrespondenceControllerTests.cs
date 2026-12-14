using System.Net;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using altinn_support_dashboard.Server.Models.correspondence;
using altinn_support_dashboard.Server.Services.Interfaces;
using AltinnSupportDashboard.Controllers;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc;
using Moq;
using Security;
using Xunit;

namespace altinn_support_dashboard.backend.Tests.Controllers
{
    public class CorrespondenceControllerTests
    {
        private const string FeatureArea = "correspondence";
        private const string Action = "correspondence";
        private const string EnvironmentName = "TT02";
        private const string UserId = "test-user";
        private const string PersonUrn = "urn:altinn:person:identifier-no:12345678901";
        private const string Ssn = "12345678901";

        private readonly Mock<ICorrespondenceService> _serviceMock;
        private readonly Mock<ITelemetryService> _telemetryServiceMock;
        private readonly CorrespondenceController _controller;

        public CorrespondenceControllerTests()
        {
            _serviceMock = new Mock<ICorrespondenceService>();
            _telemetryServiceMock = new Mock<ITelemetryService>();
            _controller = new CorrespondenceController(_serviceMock.Object, _telemetryServiceMock.Object)
            {
                ControllerContext = new ControllerContext
                {
                    HttpContext = new DefaultHttpContext
                    {
                        User = new ClaimsPrincipal(new ClaimsIdentity(new[]
                        {
                            new Claim(ClaimTypes.Name, UserId)
                        }, "TestAuth"))
                    }
                }
            };
        }

        private static string RequestJson(string recipient = PersonUrn) =>
            JsonSerializer.Serialize(new CorrespondenceUploadRequest
            {
                Correspondence = new Correspondence { ResourceType = "test-resource" },
                Recipients = [recipient]
            });

        private static string Sha256Hex(string value) =>
            Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(value)));

        private void SetupServiceReturns(CorrespondenceResponse response) =>
            _serviceMock
                .Setup(s => s.UploadCorrespondence(It.IsAny<CorrespondenceUploadRequest>()))
                .ReturnsAsync(response);

        private void SetupServiceThrows(Exception exception) =>
            _serviceMock
                .Setup(s => s.UploadCorrespondence(It.IsAny<CorrespondenceUploadRequest>()))
                .ThrowsAsync(exception);

        private IDictionary<string, string> CapturedTelemetry()
        {
            var invocation = Assert.Single(_telemetryServiceMock.Invocations,
                i => i.Method.Name == nameof(ITelemetryService.TrackSend));
            Assert.Equal(FeatureArea, invocation.Arguments[0]);
            Assert.Equal(Action, invocation.Arguments[1]);
            Assert.Equal(UserId, invocation.Arguments[2]);
            Assert.Equal(EnvironmentName, invocation.Arguments[3]);
            return Assert.IsAssignableFrom<IDictionary<string, string>>(invocation.Arguments[4]);
        }

        [Fact]
        public async Task Upload_OnSuccess_ReturnsOk_AndTracksSuccessWithCorrespondenceIds()
        {
            var id1 = Guid.NewGuid().ToString();
            var id2 = Guid.NewGuid().ToString();
            var response = new CorrespondenceResponse
            {
                StatusCode = HttpStatusCode.OK,
                ResponseBody = $$"""{"correspondences":[{"correspondenceId":"{{id1}}"},{"correspondenceId":"{{id2}}"}]}"""
            };
            SetupServiceReturns(response);

            var result = await _controller.PostCorrespondenceUpload(RequestJson(), null);

            var ok = Assert.IsType<OkObjectResult>(result);
            Assert.Same(response, ok.Value);

            var d = CapturedTelemetry();
            Assert.Equal("True", d["success"]);
            Assert.Equal("200", d["statusCode"]);
            Assert.Equal($"{id1},{id2}", d["correspondenceIds"]);
            Assert.Equal("test-resource", d["resourceType"]);
            Assert.False(d.ContainsKey("errorType"));
            Assert.False(d.ContainsKey("outcomeUnknown"));
        }

        [Theory]
        [InlineData(HttpStatusCode.BadRequest, """{"title":"Validation failed"}""")]
        [InlineData(HttpStatusCode.InternalServerError, "not json")]
        [InlineData(HttpStatusCode.Unauthorized, null)]
        public async Task Upload_OnNon2xxResponse_TracksFailure_WithoutCorrespondenceIds(HttpStatusCode status, string? body)
        {
            SetupServiceReturns(new CorrespondenceResponse { StatusCode = status, ResponseBody = body });

            await _controller.PostCorrespondenceUpload(RequestJson(), null);

            var d = CapturedTelemetry();
            Assert.Equal("False", d["success"]);
            Assert.Equal(((int)status).ToString(), d["statusCode"]);
            Assert.False(d.ContainsKey("correspondenceIds"));
        }

        [Fact]
        public async Task Upload_WhenServiceThrows_TracksFailureAndRethrows_WithoutRecipientOrMessage()
        {
            const string message = $"Invalid recipient: {PersonUrn}";
            SetupServiceThrows(new BadRequestException(message));

            await Assert.ThrowsAsync<BadRequestException>(() =>
                _controller.PostCorrespondenceUpload(RequestJson(), null));

            var d = CapturedTelemetry();
            Assert.Equal("False", d["success"]);
            Assert.Equal(nameof(BadRequestException), d["errorType"]);
            Assert.False(d.ContainsKey("outcomeUnknown"));
            Assert.False(d.ContainsKey("statusCode"));
            Assert.DoesNotContain(d.Values, v => v.Contains(Ssn));
            Assert.DoesNotContain(d.Values, v => v.Contains(PersonUrn));
            Assert.DoesNotContain(d.Values, v => v.Contains(message));
        }

        [Fact]
        public async Task Upload_OnTimeout_TracksOutcomeUnknown_AndRethrows()
        {
            SetupServiceThrows(new TaskCanceledException("The request was canceled due to the configured HttpClient.Timeout"));

            await Assert.ThrowsAsync<TaskCanceledException>(() =>
                _controller.PostCorrespondenceUpload(RequestJson(), null));

            var d = CapturedTelemetry();
            Assert.Equal("False", d["success"]);
            Assert.Equal(nameof(TaskCanceledException), d["errorType"]);
            Assert.Equal("True", d["outcomeUnknown"]);
        }

        [Theory]
        [InlineData("urn:altinn:person:identifier-no:12345678901", "person")]
        [InlineData("urn:altinn:organization:identifier-no:123456789", "organization")]
        [InlineData("urn:altinn:person:idporten-email:test@example.com", "selfIdentified")]
        [InlineData("urn:altinn:person:legacy-selfidentified:testuser", "selfIdentified")]
        [InlineData("not-a-urn", "invalid")]
        public async Task Upload_ClassifiesRecipient_AndLogsHashInsteadOfRawValue(string recipient, string expectedType)
        {
            SetupServiceReturns(new CorrespondenceResponse { StatusCode = HttpStatusCode.OK });

            await _controller.PostCorrespondenceUpload(RequestJson(recipient), null);

            var d = CapturedTelemetry();
            Assert.Equal(expectedType, d["recipientType"]);
            Assert.Equal(Sha256Hex(recipient), d["recipientHash"]);
            Assert.DoesNotContain(d.Values, v => v.Contains(recipient));
        }
    }
}
