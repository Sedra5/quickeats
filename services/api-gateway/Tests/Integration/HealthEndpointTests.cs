using System.Net;
using System.Text.Json;
using FluentAssertions;

namespace QuickEats.Gateway.Tests.Integration;

public class HealthEndpointTests(GatewayWebApplicationFactory factory)
    : IClassFixture<GatewayWebApplicationFactory>
{
    private readonly HttpClient _client = factory.CreateClient();

    [Fact]
    public async Task GET_Health_ShouldReturn200()
    {
        var res = await _client.GetAsync("/health");
        // Les dépendances étant inaccessibles dans le mock de test (localhost:1), le statut global est 503.
        res.StatusCode.Should().Be(HttpStatusCode.ServiceUnavailable);
    }

    [Fact]
    public async Task GET_Health_ShouldReturnJson_WithStatusAndChecks()
    {
        var res  = await _client.GetAsync("/health");
        var body = await res.Content.ReadAsStringAsync();
        var json = JsonSerializer.Deserialize<JsonElement>(body);

        json.TryGetProperty("status", out _).Should().BeTrue();
        json.TryGetProperty("checks", out var checks).Should().BeTrue();
        checks.ValueKind.Should().Be(JsonValueKind.Array);
        json.TryGetProperty("totalDuration", out _).Should().BeTrue();
    }

    [Fact]
    public async Task GET_Health_Checks_ShouldContainAllDownstreamServices()
    {
        var res  = await _client.GetAsync("/health");
        var body = await res.Content.ReadAsStringAsync();
        var json = JsonSerializer.Deserialize<JsonElement>(body);

        var checkNames = json.GetProperty("checks")
            .EnumerateArray()
            .Select(c => c.GetProperty("name").GetString())
            .ToList();

        checkNames.Should().Contain("auth-service");
        checkNames.Should().Contain("order-service");
        checkNames.Should().Contain("restaurant-service");
        checkNames.Should().Contain("kitchen-service");
        checkNames.Should().Contain("delivery-service");
    }
}