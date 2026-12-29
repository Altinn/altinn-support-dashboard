using Altinn.ApiClients.Maskinporten.Extensions;
using Altinn.ApiClients.Maskinporten.Services;
using altinn_support_dashboard.Server.Models;
using altinn_support_dashboard.Server.Services;
using altinn_support_dashboard.Server.Services.Interfaces;
using altinn_support_dashboard.Server.Clients;
using Microsoft.AspNetCore.Authorization;
using OpenTelemetry;
using OpenTelemetry.Metrics;
using OpenTelemetry.Trace;
using Security;

namespace AltinnSupportDashboard
{
    public class Program
    {
        public static void Main(string[] args)
        {
            CreateHostBuilder(args).Build().Run();
        }

        public static IHostBuilder CreateHostBuilder(string[] args) =>
            Host.CreateDefaultBuilder(args)
                .ConfigureWebHostDefaults(webBuilder =>
                {
                    webBuilder.UseStartup<Startup>();

                })
                .ConfigureAppConfiguration((hostingContext, config) =>
                {
                    var env = hostingContext.HostingEnvironment;

                    // Load the standard appsettings.json
                    config.AddJsonFile("appsettings.json", optional: true, reloadOnChange: true);


                    // Load environment-specific appsettings.{env}.json
                    config.AddJsonFile($"appsettings.{env.EnvironmentName}.json", optional: true, reloadOnChange: true);

                    // Load user secrets in development mode (useful for local development)
                    if (env.IsDevelopment())
                    {
                        config.AddUserSecrets<Program>();
                    }

                    // Add environment variables
                    config.AddEnvironmentVariables();

                    // (Future) Uncomment this if you switch to using Azure Key Vault
                    // config.AddAzureKeyVault(new Uri("https://<your-keyvault-name>.vault.azure.net/"), new DefaultAzureCredential());
                })
                .ConfigureLogging(logging =>
                {
                    // Add console logging
                    logging.AddConsole();
                })
                .ConfigureServices((hostContext, services) =>
                {
                    // In development, inject null so TelemetryService skips all tracking calls.
                    // In production, use Application Insights with a real connection string.
                    if (hostContext.HostingEnvironment.IsDevelopment())
                    {
                        services.AddSingleton<ITelemetryService>(_ => new TelemetryService(null));

                        // Set by the Aspire app host in tools/aspire.
                        if (!string.IsNullOrEmpty(hostContext.Configuration["OTEL_EXPORTER_OTLP_ENDPOINT"]))
                        {
                            services.AddOpenTelemetry()
                                .WithTracing(tracing => tracing.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
                                .WithMetrics(metrics => metrics.AddAspNetCoreInstrumentation().AddHttpClientInstrumentation())
                                .WithLogging()
                                .UseOtlpExporter();
                        }
                    }
                    else
                    {
                        // Required: without this, customEvents (TrackEvent) are dropped with
                        // OpenTelemetry 1.20+ or .NET 11. AI 3.x only exports logs tied to traces
                        // it considers sampled, and our request traces are treated as unsampled
                        services.AddApplicationInsightsTelemetry(options =>
                        {
                            options.EnableTraceBasedLogsSampler = false;
                        });
                        services.AddSingleton<ITelemetryService, TelemetryService>();
                    }

                    // Bind Configuration section to the Configuration class and add to DI
                    services.Configure<Configuration>(hostContext.Configuration.GetSection("Configuration"));
                    services.Configure<BrregApiConfiguration>(hostContext.Configuration.GetSection("Brreg"));
                    // Retrieve configuration values from environment variables or appsettings.json
                    var config = hostContext.Configuration.GetSection("Configuration").Get<Configuration>();

                    // Register Maskinporten clients with their respective settings (adjust as needed)
                    services.AddMaskinportenHttpClient<SettingsJwkClientDefinition>(
                        nameof(config.Production),
                        config?.Production.MaskinportenSettings, configureClientDefinition =>
                        {
                            configureClientDefinition.ClientSettings.ExhangeToAltinnToken = true;
                        });

                    services.AddMaskinportenHttpClient<SettingsJwkClientDefinition>(
                        nameof(config.TT02),
                        config?.TT02.MaskinportenSettings, configureClientDefinition =>
                        {
                            configureClientDefinition.ClientSettings.ExhangeToAltinnToken = true;
                        });

                    services.AddMemoryCache();

                    // Azure Entra ID
                    services.AddAzureEntraAuthenticationAndAuthorization(hostContext.Configuration);

                    // Register application services
                    services.AddScoped<IDataBrregService, DataBrregService>();
                    services.AddScoped<IAltinn3Service, Altinn3Service>();
                    services.AddScoped<IPartyApiClient, PartyApiClient>();
                    services.AddScoped<IPartyApiService, PartyApiService>();
                    var useClientsMocks = hostContext.Configuration.GetValue<bool>("FeatureFlags:UseClientMocks");
                    if (useClientsMocks)
                    {
                        services.AddScoped<Altinn3ApiClient>();
                        services.AddScoped<IAltinn3ApiClient>(sp =>
                            new MockAltinn3ApiClient(sp.GetRequiredService<Altinn3ApiClient>()));
                        services.AddScoped<NotificationsClient>();
                        services.AddScoped<INotificationsClient>(sp =>
                            new MockNotificationsClient(sp.GetRequiredService<NotificationsClient>()));
                        services.AddScoped<DataBrregClient>();
                        services.AddScoped<IDataBrregClient>(sp =>
                            new MockDataBrregClient(sp.GetRequiredService<DataBrregClient>()));
                        services.AddScoped<ResourceRegistryClient>();
                        services.AddScoped<IResourceRegistryClient>(sp =>
                            new MockResourceRegistryClient(sp.GetRequiredService<ResourceRegistryClient>()));
                        services.AddScoped<NotificationSendClient>();
                        services.AddScoped<INotificationSendClient>(sp =>
                            new MockNotificationSendClient(sp.GetRequiredService<NotificationSendClient>()));
                    }
                    else
                    {
                        services.AddScoped<IAltinn3ApiClient, Altinn3ApiClient>();
                        services.AddScoped<INotificationsClient, NotificationsClient>();
                        services.AddScoped<IDataBrregClient, DataBrregClient>();
                        services.AddScoped<IResourceRegistryClient, ResourceRegistryClient>();
                        services.AddScoped<INotificationSendClient, NotificationSendClient>();
                    }
                    services.AddScoped<INotificationsService, NotificationsService>();
                    services.AddScoped<IDialogportenService, DialogportenService>();
                    services.AddScoped<IDialogportenClient, DialogportenClient>();
                    services.AddScoped<ICorrespondenceClient, CorrespondenceClient>();
                    services.AddScoped<ICorrespondenceService, CorrespondenceService>();
                    services.AddScoped<INotificationSendService, NotificationSendService>();
                    services.AddScoped<ISsnTokenService, SsnTokenService>();
                    services.AddScoped<IResourceRegistryService, ResourceRegistryService>();
                });
    }
}
