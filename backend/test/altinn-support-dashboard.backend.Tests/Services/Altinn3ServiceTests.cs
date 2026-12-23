using Altinn.ApiClients.Maskinporten.Config;
using altinn_support_dashboard.Server.Models;
using altinn_support_dashboard.Server.Services;
using altinn_support_dashboard.Server.Services.Interfaces;
using Microsoft.Extensions.Caching.Memory;
using Microsoft.Extensions.Compliance.Redaction;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Models.altinn3Dtos;
using Moq;
using System.Text.Json;

namespace altinn_support_dashboard.backend.Tests.Services;


public class Altinn3ServiceTests
{
    private readonly Altinn3Service _altinnApiService;
    private readonly Mock<IAltinn3ApiClient> _mockAltinn3Client;
    private readonly Mock<IDataBrregService> _mockBreggService;
    private readonly Mock<IPartyApiService> _mockPartyService;
    private readonly Mock<ISsnTokenService> _mockSsnTokenService;
    private readonly Mock<IRedactorProvider> _mockRedactorProvider;
    private readonly Mock<ILogger<IAltinn3Service>> _mockLogger;
    private readonly Mock<IMemoryCache> _mockCache;
    private readonly Mock<IResourceRegistryService> _mockResourceRegistryService;

    public Altinn3ServiceTests()
    {
        var mockHttpClient = new Mock<IHttpClientFactory>();
        var mockConfig = new Mock<IOptions<Configuration>>();
        _mockBreggService = new Mock<IDataBrregService>();
        _mockPartyService = new Mock<IPartyApiService>();
        _mockCache = new Mock<IMemoryCache>();

        mockConfig.Setup(x => x.Value).Returns(new Configuration
        {
            TT02 = new EnvironmentConfiguration
            {
                Name = "TT02",
                ThemeName = "test-theme",
                BaseAddressAltinn3 = "https://platform.tt02.altinn.no",
                Timeout = 30,
                ApiKey = "test-api-key",
                Ocp_Apim_Subscription_Key = "test",
                MaskinportenSettings = new MaskinportenSettings
                { }
            },
            Production = new EnvironmentConfiguration
            {
                Name = "Production",
                ThemeName = "test-theme",
                BaseAddressAltinn3 = "https://platform.altinn.no",
                Timeout = 30,
                Ocp_Apim_Subscription_Key = "test",
                ApiKey = "test-api-key",
                MaskinportenSettings = new MaskinportenSettings
                { }
            },
            Correspondence = new CorrespondenceResourceType { DefaultResourceId = "default", ConfidentialityResourceId = "confident", SelfIdentifiedResourceId = "self", SecurityLvl4ResourceId = "lvl4" }
        });
        mockHttpClient.Setup(x => x.CreateClient(It.IsAny<string>()))
            .Returns(new HttpClient());

        _mockAltinn3Client = new Mock<IAltinn3ApiClient>();
        _mockSsnTokenService = new Mock<ISsnTokenService>();
        _mockRedactorProvider = new Mock<IRedactorProvider>();
        _mockLogger = new Mock<ILogger<IAltinn3Service>>();
        _mockResourceRegistryService = new Mock<IResourceRegistryService>();
        _altinnApiService = new Altinn3Service(_mockAltinn3Client.Object, _mockPartyService.Object, _mockBreggService.Object, _mockSsnTokenService.Object, _mockRedactorProvider.Object, _mockLogger.Object, _mockCache.Object, _mockResourceRegistryService.Object);
    }
    [Fact]
    public async Task GetPersonalContactsAltinn3_ReturnsContacts_WhenOrgNumberIsValid()
    {
        var validOrgNumber = "123456789";
        var jsonResponse = @"[
            {
                ""OrgNumber"": ""123456789"",
                ""NationalIdentityNumber"": ""01010112345"",
                ""Name"": ""Ola Nordmann"",
                ""Email"": ""test@test.no"",
                ""Phone"": ""12345678"",
                ""LastChanged"": ""2024-12-01T10:00:00""    
            },
            {
                ""OrgNumber"": ""123456789"",
                ""NationalIdentityNumber"": ""02020254321"",
                ""Name"": ""Kari Nordmann"",
                ""Email"": ""test1@test.no"",
                ""Phone"": ""87654321"",
                ""LastChanged"": ""2024-12-02T11:00:00""
            }
        ]";
        _mockAltinn3Client
        .Setup(x => x.GetPersonalContactsByOrg(It.IsAny<string>(), It.IsAny<string>()))
        .ReturnsAsync(jsonResponse);

        var resultList = await _altinnApiService.GetPersonalContactsByOrgAltinn3(validOrgNumber, "TT02");

        Assert.NotNull(resultList);
        Assert.Equal(2, resultList.Count);
        Assert.IsType<List<PersonalContactAltinn3>>(resultList);
    }

    [Theory]
    [InlineData("")]
    [InlineData("999")]
    [InlineData("12345678")]
    [InlineData("1234567890")]
    [InlineData("abcdefghi")]
    [InlineData("abcdefghij")]
    [InlineData("1d2d3d4d5")]
    public async Task GetPersonalContactsAltinn3_ThrowsArgumentException_WhenOrgNumberIsInvalid(string invalidOrgNumber)
    {
        await Assert.ThrowsAsync<ArgumentException>(async () => await _altinnApiService.GetPersonalContactsByOrgAltinn3(invalidOrgNumber, "TT02"));
    }

    [Fact]
    public async Task GetPersonalContactsAltinn3_UsesCorrectEnvironment()
    {
        _mockAltinn3Client
        .Setup(x => x.GetPersonalContactsByOrg("123456789", "Production"))
        .ReturnsAsync("[]");

        await _altinnApiService.GetPersonalContactsByOrgAltinn3("123456789", "Production");

        _mockAltinn3Client.Verify(x => x.GetPersonalContactsByOrg("123456789", "Production"), Times.Once);
    }

    [Fact]
    public async Task GetPersonalContactsAltinn3_ThrowsException_WhenResponseIsNull()
    {
        _mockAltinn3Client
        .Setup(x => x.GetPersonalContactsByOrg(It.IsAny<string>(), It.IsAny<string>()))
        .ReturnsAsync("null");

        await Assert.ThrowsAsync<Exception>(async () => await _altinnApiService.GetPersonalContactsByOrgAltinn3("123456789", "TT02"));
    }

    [Fact]
    public async Task GetNotificationAddressesAltinn3_ReturnsData_WhenOrgNumberIsValid()
    {
        var validOrgNumber = "123456789";
        var jsonResponse = @"[
            {
                ""notificationAddressId"": 1,
                ""countryCode"": ""NO"",
                ""email"": ""test@test.no"",
                ""phone"": ""12345678"",
                ""sourceOrgNumber"": ""123456789"",
                ""requestedOrgNumber"": ""987654321"",
                ""lastChanged"": ""2024-12-02T10:00:00""
            }
        ]";
        _mockAltinn3Client
        .Setup(x => x.GetNotificationAddressesByOrg(It.IsAny<string>(), It.IsAny<string>()))
        .ReturnsAsync(jsonResponse);

        var resultList = await _altinnApiService.GetNotificationAddressesByOrgAltinn3(validOrgNumber, "TT02");
        var result = resultList[0];

        Assert.NotNull(result);
        Assert.IsType<List<NotificationAddressDto>>(resultList);

    }

    [Theory]
    [InlineData("")]
    [InlineData("999")]
    [InlineData("12345678")]
    [InlineData("1234567890")]
    [InlineData("abcdefghi")]
    [InlineData("abcdefghij")]
    [InlineData("1d2d3d4d5")]
    public async Task GetNotificationAddressesAltinn3_ThrowsArgumentException_WhenOrgNumberIsInvalid(string invalidOrgNumber)
    {
        await Assert.ThrowsAsync<ArgumentException>(async () => await _altinnApiService.GetNotificationAddressesByOrgAltinn3(invalidOrgNumber, "TT02"));
    }

    [Fact]
    public async Task GetNotificationAddressesAltinn3_UsesCorrectEnvironment()
    {
        _mockAltinn3Client
        .Setup(x => x.GetNotificationAddressesByOrg("123456789", "Production"))
        .ReturnsAsync("[]");

        await _altinnApiService.GetNotificationAddressesByOrgAltinn3("123456789", "Production");

        _mockAltinn3Client.Verify(x => x.GetNotificationAddressesByOrg("123456789", "Production"), Times.Once);
    }

    [Fact]
    public async Task GetNotificationAddressesAltinn3_ThrowsException_WhenResponseIsNull()
    {
        _mockAltinn3Client
        .Setup(x => x.GetNotificationAddressesByOrg(It.IsAny<string>(), It.IsAny<string>()))
        .ReturnsAsync("null");

        await Assert.ThrowsAsync<Exception>(async () => await _altinnApiService.GetNotificationAddressesByOrgAltinn3("123456789", "TT02"));
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_SetsPersonType_WhenValueIsValidSsn()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345", // valid SSN
            PartyFilter = new List<PartyFilter>
        {
            new PartyFilter { Value = "123456789" } // valid org
        }
        };

        var jsonResponse = @"[
        {
            ""role"": ""Daglig leder"",
            ""right"": ""Read""
        }
    ]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(jsonResponse);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.Equal("urn:altinn:person:identifier-no", request.Type);
        Assert.Equal("urn:altinn:organization:identifier-no", request.PartyFilter[0].Type);
    }
    [Fact]
    public async Task GetRolesAndRightsAltinn3_SetsOrgType_WhenValueIsOrgNumber()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "123456789",
            PartyFilter = new List<PartyFilter>()
        };

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync("[]");

        await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.Equal("urn:altinn:organization:identifier-no", request.Type);
    }
    [Fact]
    public async Task GetRolesAndRightsAltinn3_ReturnsEmptyDto_WhenResponseIsNull()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "123456789",
            PartyFilter = new List<PartyFilter>()
        };

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync("null");

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.Null(result.AuthorizedAccessPackages);
        Assert.Null(result.AuthorizedResourceDetails);
        Assert.Null(result.AuthorizedRoles);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_ReturnsSubunitAccessPackages_WhenReporteeIsSubunit()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345",
            PartyFilter = new List<PartyFilter>
            {
                new PartyFilter { Value = "314782860" }
            }
        };

        var jsonResponse = @"[
            {
                ""organizationNumber"": ""313062090"",
                ""name"": ""Parent AS"",
                ""authorizedAccessPackages"": [],
                ""authorizedResources"": [],
                ""authorizedRoles"": [],
                ""authorizedInstances"": [],
                ""subunits"": [
                    {
                        ""organizationNumber"": ""314782860"",
                        ""name"": ""Parent AS avd"",
                        ""authorizedAccessPackages"": [""maskinporten-scopes"", ""motta-nabo-og-planvarsel""],
                        ""authorizedResources"": [],
                        ""authorizedRoles"": [],
                        ""authorizedInstances"": [],
                        ""subunits"": []
                    }
                ]
            }
        ]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(jsonResponse);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.Equal("314782860", result.OrganizationNumber);
        Assert.NotNull(result.AuthorizedAccessPackages);
        Assert.Contains("maskinporten-scopes", result.AuthorizedAccessPackages);
        Assert.Contains("motta-nabo-og-planvarsel", result.AuthorizedAccessPackages);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_ReturnsTopLevelAccessPackages_WhenReporteeIsMainUnit()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345",
            PartyFilter = new List<PartyFilter>
            {
                new PartyFilter { Value = "313062090" }
            }
        };

        var jsonResponse = @"[
            {
                ""organizationNumber"": ""313062090"",
                ""name"": ""Main AS"",
                ""authorizedAccessPackages"": [""regnskapsfoerer-rettigheter""],
                ""authorizedResources"": [],
                ""authorizedRoles"": [],
                ""authorizedInstances"": [],
                ""subunits"": []
            }
        ]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(jsonResponse);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.Equal("313062090", result.OrganizationNumber);
        Assert.NotNull(result.AuthorizedAccessPackages);
        Assert.Contains("regnskapsfoerer-rettigheter", result.AuthorizedAccessPackages);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_DoesNotReturnParentAccessPackages_WhenReporteeIsSubunit()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345",
            PartyFilter = new List<PartyFilter>
            {
                new PartyFilter { Value = "314782860" }
            }
        };

        var jsonResponse = @"[
            {
                ""organizationNumber"": ""313062090"",
                ""name"": ""Parent AS"",
                ""authorizedAccessPackages"": [""parent-only-package""],
                ""authorizedResources"": [],
                ""authorizedRoles"": [],
                ""authorizedInstances"": [],
                ""subunits"": [
                    {
                        ""organizationNumber"": ""314782860"",
                        ""name"": ""Parent AS avd"",
                        ""authorizedAccessPackages"": [""subunit-package""],
                        ""authorizedResources"": [],
                        ""authorizedRoles"": [],
                        ""authorizedInstances"": [],
                        ""subunits"": []
                    }
                ]
            }
        ]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(jsonResponse);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.NotNull(result.AuthorizedAccessPackages);
        Assert.Contains("subunit-package", result.AuthorizedAccessPackages);
        Assert.DoesNotContain("parent-only-package", result.AuthorizedAccessPackages);
    }

    private void SetupCacheMiss()
    {
        object? cachedValue = null;
        _mockCache
            .Setup(m => m.TryGetValue(It.IsAny<object>(), out cachedValue!))
            .Returns(false);

        var mockEntry = new Mock<ICacheEntry>();
        mockEntry.SetupAllProperties();
        _mockCache
            .Setup(m => m.CreateEntry(It.IsAny<object>()))
            .Returns(mockEntry.Object);
    }

    [Fact]
    public async Task GetAltinn2RolesList_ReturnsList_WhenCacheIsEmpty()
    {
        var rolesJson = @"[
            {""id"": ""1"", ""name"": ""Daglig leder"", ""code"": ""DAGL""},
            {""id"": ""2"", ""name"": ""Styreleder"", ""code"": ""STYR""}
        ]";

        SetupCacheMiss();
        _mockAltinn3Client
            .Setup(x => x.GetAltinn2RolesList(It.IsAny<string>()))
            .ReturnsAsync(rolesJson);

        var result = await _altinnApiService.GetAltinn2RolesList("TT02");

        Assert.NotNull(result);
        Assert.Equal(2, result.Count);
        Assert.Equal("DAGL", result[0].code);
        Assert.Equal("Daglig leder", result[0].name);
    }

    [Fact]
    public async Task GetAltinn2RolesList_ReturnsCachedList_WhenCacheIsPopulated()
    {
        var cachedRoles = new List<Altinn2RoleDto>
        {
            new Altinn2RoleDto { id = "1", name = "Cached Role", code = "CACH" }
        };

        object? cachedValue = cachedRoles;
        _mockCache
            .Setup(m => m.TryGetValue(It.IsAny<object>(), out cachedValue!))
            .Returns(true);

        var result = await _altinnApiService.GetAltinn2RolesList("TT02");

        Assert.NotNull(result);
        Assert.Single(result);
        Assert.Equal("CACH", result[0].code);
        _mockAltinn3Client.Verify(x => x.GetAltinn2RolesList(It.IsAny<string>()), Times.Never);
    }

    [Fact]
    public async Task GetAltinn2RolesList_ThrowsException_WhenClientReturnsNull()
    {
        SetupCacheMiss();
        _mockAltinn3Client
            .Setup(x => x.GetAltinn2RolesList(It.IsAny<string>()))
            .ReturnsAsync("null");

        await Assert.ThrowsAsync<Exception>(async () => await _altinnApiService.GetAltinn2RolesList("TT02"));
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_MapsRoleCodesToNames_WhenCodesExistInRolesList()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345",
            PartyFilter = new List<PartyFilter>
            {
                new PartyFilter { Value = "123456789" }
            }
        };

        var rolesAndRightsJson = @"[
            {
                ""organizationNumber"": ""123456789"",
                ""name"": ""Test AS"",
                ""authorizedAccessPackages"": [],
                ""authorizedResources"": [],
                ""authorizedRoles"": [""DAGL""],
                ""authorizedInstances"": [],
                ""subunits"": []
            }
        ]";

        var altinn2RolesJson = @"[{""id"": ""1"", ""name"": ""Daglig leder"", ""code"": ""DAGL""}]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(rolesAndRightsJson);

        SetupCacheMiss();
        _mockAltinn3Client
            .Setup(x => x.GetAltinn2RolesList("TT02"))
            .ReturnsAsync(altinn2RolesJson);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.NotNull(result.AuthorizedRoles);
        Assert.Contains("Daglig leder", result.AuthorizedRoles);
        Assert.DoesNotContain("DAGL", result.AuthorizedRoles);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_FallsBackToCode_WhenCodeNotInRolesList()
    {
        var request = new RolesAndRightsRequest
        {
            Value = "01010112345",
            PartyFilter = new List<PartyFilter>
            {
                new PartyFilter { Value = "123456789" }
            }
        };

        var rolesAndRightsJson = @"[
            {
                ""organizationNumber"": ""123456789"",
                ""name"": ""Test AS"",
                ""authorizedAccessPackages"": [],
                ""authorizedResources"": [],
                ""authorizedRoles"": [""UNKN""],
                ""authorizedInstances"": [],
                ""subunits"": []
            }
        ]";

        var altinn2RolesJson = @"[{""id"": ""1"", ""name"": ""Daglig leder"", ""code"": ""DAGL""}]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(rolesAndRightsJson);

        SetupCacheMiss();
        _mockAltinn3Client
            .Setup(x => x.GetAltinn2RolesList("TT02"))
            .ReturnsAsync(altinn2RolesJson);

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(request, null, "TT02");

        Assert.NotNull(result);
        Assert.NotNull(result.AuthorizedRoles);
        Assert.Contains("UNKN", result.AuthorizedRoles);
    }

    private void SetupRolesAndRightsWithResources(params string[] resourceCodes)
    {
        var resourcesJson = JsonSerializer.Serialize(resourceCodes);
        var rolesAndRightsJson = $@"[
            {{
                ""organizationNumber"": ""123456789"",
                ""name"": ""Test AS"",
                ""authorizedAccessPackages"": [],
                ""authorizedResources"": {resourcesJson},
                ""authorizedRoles"": [],
                ""authorizedInstances"": [],
                ""subunits"": []
            }}
        ]";

        _mockAltinn3Client
            .Setup(x => x.GetRolesAndRightsAltinn3(It.IsAny<RolesAndRightsRequest>(), null, "TT02"))
            .ReturnsAsync(rolesAndRightsJson);

        _mockResourceRegistryService
            .Setup(x => x.GetResourceList("TT02"))
            .ReturnsAsync(new List<ResourceDetailsDto>
            {
                new ResourceDetailsDto
                {
                    Identifier = "ksdigi-svarut-post",
                    Title = new ResourceTitle { NB = "Lese post fra SvarUt" }
                }
            });
    }

    private static RolesAndRightsRequest CreateRolesRequest() => new RolesAndRightsRequest
    {
        Value = "01010112345",
        PartyFilter = new List<PartyFilter> { new PartyFilter { Value = "123456789" } }
    };

    [Fact]
    public async Task GetRolesAndRightsAltinn3_SetsResourceDetails_WithCodeAndName()
    {
        SetupRolesAndRightsWithResources("ksdigi-svarut-post");

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(CreateRolesRequest(), null, "TT02");

        Assert.NotNull(result.AuthorizedResourceDetails);
        var resource = Assert.Single(result.AuthorizedResourceDetails);
        Assert.Equal("ksdigi-svarut-post", resource.Identifier);
        Assert.Equal("Lese post fra SvarUt", resource.Name);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_ResourceNameIsNull_WhenNotInRegistry()
    {
        SetupRolesAndRightsWithResources("unknown-resource");

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(CreateRolesRequest(), null, "TT02");

        Assert.NotNull(result.AuthorizedResourceDetails);
        var resource = Assert.Single(result.AuthorizedResourceDetails);
        Assert.Equal("unknown-resource", resource.Identifier);
        Assert.Null(resource.Name);
    }

    [Fact]
    public async Task GetRolesAndRightsAltinn3_KeepsResourceIdentifiersWithoutNames_WhenConvertNamesIsFalse()
    {
        SetupRolesAndRightsWithResources("ksdigi-svarut-post");

        var result = await _altinnApiService.GetRolesAndRightsAltinn3(CreateRolesRequest(), null, "TT02", convertNames: false);

        Assert.NotNull(result.AuthorizedResourceDetails);
        var resource = Assert.Single(result.AuthorizedResourceDetails);
        Assert.Equal("ksdigi-svarut-post", resource.Identifier);
        Assert.Null(resource.Name);
    }

    // ---- GetOrganizationsByPhoneAltinn3 ----

    [Fact]
    public async Task GetOrganizationsByPhoneAltinn3_CallsPersonalContactsWithoutCountryCode()
    {
        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);
        _mockAltinn3Client
            .Setup(x => x.GetNotificationAddressesByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetOrganizationsByPhoneAltinn3("+4791234567", "TT02");

        _mockAltinn3Client.Verify(x => x.GetPersonalContactsByPhone("91234567", null, "TT02"), Times.Once);
    }

    // ---- GetPersonalContactsByPhoneAltinn3 ----

    [Fact]
    public async Task GetPersonalContactsByPhoneAltinn3_OnlyCallsWithoutCountryCode_WhenPrefixPresent()
    {
        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetPersonalContactsByPhoneAltinn3("+4791234567", "TT02");

        _mockAltinn3Client.Verify(x => x.GetPersonalContactsByPhone("91234567", null, "TT02"), Times.Once);
        _mockAltinn3Client.Verify(
            x => x.GetPersonalContactsByPhone(It.IsAny<string>(), It.Is<string?>(c => c != null), It.IsAny<string>()),
            Times.Never);
    }

    [Fact]
    public async Task GetPersonalContactsByPhoneAltinn3_OnlyCallsWithoutCountryCode_WhenNoPrefixGiven()
    {
        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetPersonalContactsByPhoneAltinn3("91234567", "TT02");

        _mockAltinn3Client.Verify(x => x.GetPersonalContactsByPhone("91234567", null, "TT02"), Times.Once);
        _mockAltinn3Client.Verify(
            x => x.GetPersonalContactsByPhone(It.IsAny<string>(), It.Is<string?>(c => c != null), It.IsAny<string>()),
            Times.Never);
    }

    [Fact]
    public async Task GetPersonalContactsByPhoneAltinn3_KeepsAllMatches_EvenWhenSearchHasCountryCode()
    {
        const string localNumber = "40294614";

        var bareContact = new PersonalContactDto
        {
            NationalIdentityNumber = "01010112345",
            Name = "Bare Contact",
            Email = "bare@test.no",
            Phone = localNumber,
            OrganizationNumber = "111111111"
        };
        var differentlyCodedContact = new PersonalContactDto
        {
            NationalIdentityNumber = "02020254321",
            Name = "Other Country Contact",
            Email = "other@test.no",
            Phone = "+4740294614",
            OrganizationNumber = "222222222"
        };

        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByPhone(localNumber, null, "TT02"))
            .ReturnsAsync(JsonSerializer.Serialize(new List<PersonalContactDto> { bareContact, differentlyCodedContact }));

        var result = await _altinnApiService.GetPersonalContactsByPhoneAltinn3("+4640294614", "TT02");

        Assert.Equal(2, result.Count);
    }

    [Fact]
    public async Task GetPersonalContactsByPhoneAltinn3_KeepsAllMatches_WhenSearchHasNoCountryCode()
    {
        const string localNumber = "40294614";

        var bareContact = new PersonalContactDto
        {
            NationalIdentityNumber = "01010112345",
            Name = "Bare Contact",
            Email = "bare@test.no",
            Phone = localNumber,
            OrganizationNumber = "111111111"
        };
        var codedContact = new PersonalContactDto
        {
            NationalIdentityNumber = "02020254321",
            Name = "Coded Contact",
            Email = "coded@test.no",
            Phone = "+4740294614",
            OrganizationNumber = "222222222"
        };

        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByPhone(localNumber, null, "TT02"))
            .ReturnsAsync(JsonSerializer.Serialize(new List<PersonalContactDto> { bareContact, codedContact }));

        var result = await _altinnApiService.GetPersonalContactsByPhoneAltinn3(localNumber, "TT02");

        Assert.Equal(2, result.Count);
    }

    // ---- GetNotificationAddressesByPhoneAltinn3 ----

    [Fact]
    public async Task GetNotificationAddressesByPhoneAltinn3_SendsCountryCode_ForDefaultCountry()
    {
        _mockAltinn3Client
            .Setup(x => x.GetNotificationAddressesByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetNotificationAddressesByPhoneAltinn3("+4791234567", "TT02");

        _mockAltinn3Client.Verify(x => x.GetNotificationAddressesByPhone("91234567", "+47", "TT02"), Times.Once);
    }

    [Fact]
    public async Task GetNotificationAddressesByPhoneAltinn3_OnlyCallsWithoutCountryCode_WhenNoPrefixGiven()
    {
        _mockAltinn3Client
            .Setup(x => x.GetNotificationAddressesByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetNotificationAddressesByPhoneAltinn3("91234567", "TT02");

        _mockAltinn3Client.Verify(x => x.GetNotificationAddressesByPhone("91234567", null, "TT02"), Times.Once);
    }

    [Fact]
    public async Task GetNotificationAddressesByPhoneAltinn3_OnlyCallsWithCountryCode_ForNonDefaultCountry()
    {
        _mockAltinn3Client
            .Setup(x => x.GetNotificationAddressesByPhone(It.IsAny<string>(), It.IsAny<string?>(), It.IsAny<string>()))
            .ReturnsAsync(string.Empty);

        await _altinnApiService.GetNotificationAddressesByPhoneAltinn3("+4640294614", "TT02");

        _mockAltinn3Client.Verify(x => x.GetNotificationAddressesByPhone("40294614", "+46", "TT02"), Times.Once);
        _mockAltinn3Client.Verify(x => x.GetNotificationAddressesByPhone(It.IsAny<string>(), null, It.IsAny<string>()), Times.Never);
    }

    // ---- Email flows ----

    [Fact]
    public async Task GetPersonalContactsByEmailAltinn3_ReturnsContacts_WhenEmailIsValid()
    {
        var contact = new PersonalContactDto
        {
            NationalIdentityNumber = "01010112345",
            Name = "Ola Nordmann",
            Email = "test@test.no",
            Phone = "91234567",
            OrganizationNumber = "111111111"
        };
        _mockAltinn3Client
            .Setup(x => x.GetPersonalContactsByEmail("test@test.no", "TT02"))
            .ReturnsAsync(JsonSerializer.Serialize(new List<PersonalContactDto> { contact }));

        var result = await _altinnApiService.GetPersonalContactsByEmailAltinn3("test@test.no", "TT02");

        Assert.Single(result);
    }

    [Theory]
    [InlineData("")]
    [InlineData("not-an-email")]
    public async Task GetPersonalContactsByEmailAltinn3_ThrowsArgumentException_WhenEmailIsInvalid(string invalidEmail)
    {
        await Assert.ThrowsAsync<ArgumentException>(
            async () => await _altinnApiService.GetPersonalContactsByEmailAltinn3(invalidEmail, "TT02"));
    }

}
