using System.Net;
using System.Net.Http.Headers;
using FluentAssertions;

namespace QuickEats.Gateway.Tests.Integration;

public class AuthenticationTests(GatewayWebApplicationFactory factory)
    : IClassFixture<GatewayWebApplicationFactory>
{
    private readonly HttpClient _client = factory.CreateClient(
        new Microsoft.AspNetCore.Mvc.Testing.WebApplicationFactoryClientOptions
        {
            AllowAutoRedirect = false,
        });

    // ── Routes publiques — pas de JWT requis ──────────────────────────────

    [Fact]
    public async Task AuthRoutes_ShouldBeAccessible_WithoutToken()
    {
        // /api/auth/* est public — le gateway ne doit pas retourner 401
        // (YARP va tenter de proxifier — on aura une erreur de connexion, pas 401)
        var res = await _client.PostAsync("/api/auth/login",
            new StringContent(
                """{"email":"test@test.com","password":"Test1234!"}""",
                System.Text.Encoding.UTF8,
                "application/json"));

        // Pas 401 — le gateway laisse passer (l'erreur vient du downstream absent)
        res.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized);
    }

    // ── Routes protégées — JWT requis ────────────────────────────────────

    [Theory]
    [InlineData("/api/orders")]
    [InlineData("/api/restaurants")]
    public async Task ProtectedRoutes_ShouldReturn401_WithoutToken(string path)
    {
        var res = await _client.GetAsync(path);
        res.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Theory]
    [InlineData("/api/orders")]
    [InlineData("/api/restaurants")]
    public async Task ProtectedRoutes_ShouldNotReturn401_WithValidToken(string path)
    {
        var token = factory.GenerateJwt(roles: ["CLIENT"]);
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.GetAsync(path);

        // Le gateway accepte le token — l'erreur éventuelle vient du downstream absent
        res.StatusCode.Should().NotBe(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task ShouldReturn401_WithExpiredToken()
    {
        var token = factory.GenerateExpiredJwt();
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.GetAsync("/api/orders");
        res.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    [Fact]
    public async Task ShouldReturn401_WithMalformedToken()
    {
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", "not.a.valid.jwt");

        var res = await _client.GetAsync("/api/orders");
        res.StatusCode.Should().Be(HttpStatusCode.Unauthorized);
    }

    // ── Routes avec politique par rôle ───────────────────────────────────

    [Fact]
    public async Task KitchenRoute_ShouldReturn403_ForClientRole()
    {
        var token = factory.GenerateJwt(roles: ["CLIENT"]); // pas RESTAURANT_MANAGER
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.GetAsync("/api/kitchen");
        res.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task KitchenRoute_ShouldNotReturn403_ForRestaurantManagerRole()
    {
        var token = factory.GenerateJwt(roles: ["RESTAURANT_MANAGER"]);
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.GetAsync("/api/kitchen");
        res.StatusCode.Should().NotBe(HttpStatusCode.Forbidden);
    }

    [Fact]
    public async Task DeliveryRoute_ShouldReturn403_ForClientRole()
    {
        var token = factory.GenerateJwt(roles: ["CLIENT"]);
        _client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        var res = await _client.GetAsync("/api/delivery");
        res.StatusCode.Should().Be(HttpStatusCode.Forbidden);
    }
}