using System.Net.Http.Headers;
using FluentAssertions;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Http;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.DependencyInjection;

namespace QuickEats.Gateway.Tests.Integration;

public class HeaderPropagationTests
{
    // Fabrique spécialisée qui capture les headers reçus par le "downstream"
    private class HeaderCapturingFilter : IStartupFilter
    {
        public Dictionary<string, string> CapturedHeaders { get; }

        public HeaderCapturingFilter(Dictionary<string, string> capturedHeaders)
        {
            CapturedHeaders = capturedHeaders;
        }

        public Action<IApplicationBuilder> Configure(Action<IApplicationBuilder> next)
        {
            return app =>
            {
                app.Use(async (ctx, nextMiddleware) =>
                {
                    // Laisse le pipeline s'exécuter (Auth, JwtHeaderMiddleware, YARP...)
                    await nextMiddleware();

                    // Après l'exécution, on vérifie si les headers ont bien été ajoutés sur la requête
                    if (ctx.Request.Path.StartsWithSegments("/api/orders"))
                    {
                        foreach (var header in ctx.Request.Headers)
                            CapturedHeaders[header.Key] = header.Value.ToString();
                    }
                });
                next(app);
            };
        }
    }

    private class HeaderCapturingFactory : GatewayWebApplicationFactory
    {
        public Dictionary<string, string> CapturedHeaders { get; } = new();

        protected override void ConfigureWebHost(IWebHostBuilder builder)
        {
            base.ConfigureWebHost(builder);

            builder.ConfigureServices(services =>
            {
                services.AddSingleton<IStartupFilter>(new HeaderCapturingFilter(CapturedHeaders));
            });
        }
    }

    [Fact]
    public async Task ShouldPropagate_XUserIdHeader_ToDownstream()
    {
        await using var factory = new HeaderCapturingFactory();
        var client = factory.CreateClient();

        var token = factory.GenerateJwt(userId: "user-abc-123", roles: ["CLIENT"]);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        await client.GetAsync("/api/orders");

        factory.CapturedHeaders.Should().ContainKey("X-User-Id");
        factory.CapturedHeaders["X-User-Id"].Should().Be("user-abc-123");
    }

    [Fact]
    public async Task ShouldPropagate_XUserRolesHeader_ToDownstream()
    {
        await using var factory = new HeaderCapturingFactory();
        var client = factory.CreateClient();

        var token = factory.GenerateJwt(roles: ["CLIENT", "ADMIN"]);
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", token);

        await client.GetAsync("/api/orders");

        factory.CapturedHeaders.Should().ContainKey("X-User-Roles");
        factory.CapturedHeaders["X-User-Roles"].Should().Contain("CLIENT");
        factory.CapturedHeaders["X-User-Roles"].Should().Contain("ADMIN");
    }

    [Fact]
    public async Task ShouldNotPropagate_Headers_ForAnonymousRequest()
    {
        await using var factory = new HeaderCapturingFactory();
        var client = factory.CreateClient();

        await client.GetAsync("/api/orders");

        factory.CapturedHeaders.Should().NotContainKey("X-User-Id");
        factory.CapturedHeaders.Should().NotContainKey("X-User-Roles");
    }
}