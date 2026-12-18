using System.Collections.Generic;
using System.Threading.Tasks;
using Models.notifications;
using Moq;
using Xunit;

public class NotificationSendServiceTests
{
    private const string EnvironmentName = "TT02";
    private const string IdempotencyId = "5f98c36c-653f-4de0-b75f-24711eaee568";
    private const string SendersReference = "asd-test-ref";

    private readonly Mock<INotificationSendClient> _clientMock;
    private readonly NotificationSendService _service;

    public NotificationSendServiceTests()
    {
        _clientMock = new Mock<INotificationSendClient>();
        _clientMock
            .Setup(c => c.SendInstantEmail(It.IsAny<InstantEmailOrderRequest>(), It.IsAny<string>()))
            .ReturnsAsync(new NotificationSendResponse());
        _clientMock
            .Setup(c => c.SendInstantSms(It.IsAny<InstantSmsOrderRequest>(), It.IsAny<string>()))
            .ReturnsAsync(new NotificationSendResponse());

        _service = new NotificationSendService(_clientMock.Object);
    }

    [Fact]
    public async Task SendTestEmail_WithValidEmail_PassesOrderAndEnvironmentToClient()
    {
        var request = new NotificationSendRequest { EmailAddress = "test@example.com" };

        await _service.SendTestEmail(request, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantEmail(
            It.Is<InstantEmailOrderRequest>(o =>
                o.RecipientEmail.EmailAddress == "test@example.com" &&
                o.RecipientEmail.EmailSettings.ContentType == "Plain"),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestEmail_AlwaysUsesFixedSubjectAndBody()
    {
        await _service.SendTestEmail(new NotificationSendRequest { EmailAddress = "test@example.com" }, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantEmail(
            It.Is<InstantEmailOrderRequest>(o =>
                o.RecipientEmail.EmailSettings.Subject == "Varslingstest Altinn" &&
                o.RecipientEmail.EmailSettings.Body.StartsWith("Dette er en varslingstest fra Altinn") &&
                o.RecipientEmail.EmailSettings.Body.Contains("Denne meldingen kan ikke besvares")),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestEmail_UsesSendersReferenceFromCaller()
    {
        await _service.SendTestEmail(new NotificationSendRequest { EmailAddress = "test@example.com" }, EnvironmentName, IdempotencyId, "asd-test-123");

        _clientMock.Verify(c => c.SendInstantEmail(
            It.Is<InstantEmailOrderRequest>(o => o.SendersReference == "asd-test-123"),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestEmail_UsesIdempotencyIdFromCaller()
    {
        await _service.SendTestEmail(new NotificationSendRequest { EmailAddress = "test@example.com" }, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantEmail(
            It.Is<InstantEmailOrderRequest>(o => o.IdempotencyId == IdempotencyId),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestEmail_SameIdempotencyId_IsSentUnchangedOnRetry()
    {
        var orders = new List<InstantEmailOrderRequest>();
        _clientMock
            .Setup(c => c.SendInstantEmail(It.IsAny<InstantEmailOrderRequest>(), It.IsAny<string>()))
            .Callback<InstantEmailOrderRequest, string>((o, _) => orders.Add(o))
            .ReturnsAsync(new NotificationSendResponse());

        var request = new NotificationSendRequest { EmailAddress = "test@example.com" };
        await _service.SendTestEmail(request, EnvironmentName, IdempotencyId, SendersReference);
        await _service.SendTestEmail(request, EnvironmentName, IdempotencyId, SendersReference);

        Assert.Equal(2, orders.Count);
        Assert.All(orders, o => Assert.Equal(IdempotencyId, o.IdempotencyId));
    }

    [Fact]
    public async Task SendTestEmail_TrimsEmailAddress()
    {
        var request = new NotificationSendRequest { EmailAddress = "  test@example.com  " };

        await _service.SendTestEmail(request, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantEmail(
            It.Is<InstantEmailOrderRequest>(o => o.RecipientEmail.EmailAddress == "test@example.com"),
            EnvironmentName),
            Times.Once);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    [InlineData("missing@domain")]
    public async Task SendTestEmail_WithInvalidEmail_ThrowsBadRequest(string email)
    {
        var request = new NotificationSendRequest { EmailAddress = email };

        await Assert.ThrowsAsync<BadRequestException>(() => _service.SendTestEmail(request, EnvironmentName, IdempotencyId, SendersReference));

        _clientMock.Verify(c => c.SendInstantEmail(It.IsAny<InstantEmailOrderRequest>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task SendTestEmail_ReturnsClientResponse()
    {
        var expected = new NotificationSendResponse { ResponseBody = "body" };
        _clientMock
            .Setup(c => c.SendInstantEmail(It.IsAny<InstantEmailOrderRequest>(), EnvironmentName))
            .ReturnsAsync(expected);

        var result = await _service.SendTestEmail(new NotificationSendRequest { EmailAddress = "test@example.com" }, EnvironmentName, IdempotencyId, SendersReference);

        Assert.Same(expected, result);
    }

    [Theory]
    [InlineData("99999999", "+4799999999")]
    [InlineData("999 99 999", "+4799999999")]
    [InlineData("4799999999", "+4799999999")]
    [InlineData("+4799999999", "+4799999999")]
    [InlineData("004799999999", "+4799999999")]
    [InlineData("  +47 999 99 999  ", "+4799999999")]
    [InlineData("+46701234567", "+46701234567")]
    [InlineData("0046701234567", "+46701234567")]
    [InlineData("+47 41 23 45 67", "+4741234567")]     // 4xx mobile series
    [InlineData("٩٩٩٩٩٩٩٩", "+4799999999")]             // Unicode digits are sent upstream as ASCII
    [InlineData("99\t999 999", "+4799999999")]
    [InlineData("00 47 999 99 999", "+4799999999")]
    public async Task SendTestSms_SendsLibphonenumberE164Format(string input, string expected)
    {
        await _service.SendTestSms(new NotificationSendSmsRequest { PhoneNumber = input }, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantSms(
            It.Is<InstantSmsOrderRequest>(o => o.RecipientSms.PhoneNumber == expected),
            EnvironmentName),
            Times.Once);
    }

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    [InlineData("abcdefgh")]
    [InlineData("1234567")]            // too short to be local, and no country code
    [InlineData("123456789")]
    [InlineData("9999-9999")]          // no country code, and not 8 bare digits
    [InlineData("46701234567")]        // foreign number without + or 00
    [InlineData("+4712345678")]        // right length, but not a Norwegian number series (Notifications returns 400)
    [InlineData("12345678")]           // becomes +4712345678
    [InlineData("4712345678")]         // becomes +4712345678
    [InlineData("+479999999")]         // too short for Norway
    [InlineData("+47999999999")]       // too long for Norway
    [InlineData("00479999999")]
    [InlineData("00123456")]           // +1 with too few digits
    [InlineData("+1234567890123456")]
    [InlineData("+0123456789")]        // no country code 0
    [InlineData("000123456789")]
    public async Task SendTestSms_WithInvalidPhoneNumber_ThrowsBadRequest(string phoneNumber)
    {
        var request = new NotificationSendSmsRequest { PhoneNumber = phoneNumber };

        await Assert.ThrowsAsync<BadRequestException>(() => _service.SendTestSms(request, EnvironmentName, IdempotencyId, SendersReference));

        _clientMock.Verify(c => c.SendInstantSms(It.IsAny<InstantSmsOrderRequest>(), It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task SendTestSms_AlwaysUsesFixedSenderAndBody()
    {
        await _service.SendTestSms(new NotificationSendSmsRequest { PhoneNumber = "99999999" }, EnvironmentName, IdempotencyId, SendersReference);

        _clientMock.Verify(c => c.SendInstantSms(
            It.Is<InstantSmsOrderRequest>(o =>
                o.RecipientSms.SmsSettings.Sender == "Altinn" &&
                o.RecipientSms.SmsSettings.Body.StartsWith("Dette er en varslingstest fra Altinn") &&
                o.RecipientSms.SmsSettings.Body.Contains("Denne meldingen kan ikke besvares")),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestSms_UsesIdempotencyIdAndSendersReferenceFromCaller()
    {
        await _service.SendTestSms(new NotificationSendSmsRequest { PhoneNumber = "99999999" }, EnvironmentName, IdempotencyId, "asd-test-123");

        _clientMock.Verify(c => c.SendInstantSms(
            It.Is<InstantSmsOrderRequest>(o => o.IdempotencyId == IdempotencyId && o.SendersReference == "asd-test-123"),
            EnvironmentName),
            Times.Once);
    }

    [Fact]
    public async Task SendTestSms_ReturnsClientResponse()
    {
        var expected = new NotificationSendResponse { ResponseBody = "body" };
        _clientMock
            .Setup(c => c.SendInstantSms(It.IsAny<InstantSmsOrderRequest>(), EnvironmentName))
            .ReturnsAsync(expected);

        var result = await _service.SendTestSms(new NotificationSendSmsRequest { PhoneNumber = "99999999" }, EnvironmentName, IdempotencyId, SendersReference);

        Assert.Same(expected, result);
    }
}
