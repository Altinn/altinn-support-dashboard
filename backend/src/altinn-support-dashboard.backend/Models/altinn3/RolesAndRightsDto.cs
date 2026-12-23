namespace Models.altinn3Dtos;

public class RolesAndRightsDto
{
    public string? Name { get; set; }
    public required string OrganizationNumber { get; set; }
    public List<string>? AuthorizedAccessPackages { get; set; }
    public List<AuthorizedResourceDto>? AuthorizedResourceDetails { get; set; }
    public List<string>? AuthorizedRoles { get; set; }
    public List<AuthorizedInstanceDto>? AuthorizedInstances { get; set; }
}

public class AuthorizedResourceDto
{
    public required string Identifier { get; set; }
    public string? Name { get; set; } //null when names are not converted, or the resource is not found in the resource registry
}

public class AuthorizedInstanceDto
{
    public string? ResourceId { get; set; }
    public string? InstanceId { get; set; }
    public string? InstanceRef { get; set; }
}
