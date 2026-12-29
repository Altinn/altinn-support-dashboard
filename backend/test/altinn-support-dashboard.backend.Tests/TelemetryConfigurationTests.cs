using AltinnSupportDashboard;
using Microsoft.ApplicationInsights.AspNetCore.Extensions;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Options;

public class TelemetryConfigurationTests
{
    [Fact]
    public void ApplicationInsights_HasTraceBasedLogsSamplerDisabled_SoCustomEventsAreNotDropped()
    {
        // Arrange
        var host = Program.CreateHostBuilder([])
            .UseEnvironment("Production")
            .Build();

        // Act
        var telemetryOptions = host.Services.GetRequiredService<IOptions<ApplicationInsightsServiceOptions>>().Value;

        // Assert
        Assert.False(telemetryOptions.EnableTraceBasedLogsSampler, "EnableTraceBasedLogsSampler should be false to ensure custom events are not dropped.");
    }
}