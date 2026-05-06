using System.Security.Claims;
using FluentAssertions;
using Microsoft.AspNetCore.Http;
using QuickEats.Gateway.Middleware;

namespace QuickEats.Gateway.Tests.Middleware;

public class JwtUserHeaderMiddlewareTests
{
    private static DefaultHttpContext MakeAuthenticatedContext(
        string userId,
        params string[] roles)
    {
        var claims = new List<Claim>
        {
            new("sub", userId),
        };
        claims.AddRange(roles.Select(r => new Claim("roles", r)));

        var identity  = new ClaimsIdentity(claims, "Bearer");
        var principal = new ClaimsPrincipal(identity);

        var ctx = new DefaultHttpContext();
        ctx.User = principal;
        return ctx;
    }

    private static DefaultHttpContext MakeAnonymousContext()
    {
        return new DefaultHttpContext();  // User.Identity.IsAuthenticated = false
    }

    // ── Utilisateur authentifié ────────────────────────────────────────────

    [Fact]
    public async Task ShouldAddXUserIdHeader_WhenAuthenticated()
    {
        var middleware = new JwtUserHeaderMiddleware(_ => Task.CompletedTask);
        var ctx = MakeAuthenticatedContext("user-uuid-1", "CLIENT");

        await middleware.InvokeAsync(ctx);

        ctx.Request.Headers["X-User-Id"].ToString().Should().Be("user-uuid-1");
    }

    [Fact]
    public async Task ShouldAddXUserRolesHeader_WhenAuthenticated()
    {
        var middleware = new JwtUserHeaderMiddleware(_ => Task.CompletedTask);
        var ctx = MakeAuthenticatedContext("user-uuid-1", "CLIENT", "ADMIN");

        await middleware.InvokeAsync(ctx);

        ctx.Request.Headers["X-User-Roles"].ToString().Should().Be("CLIENT,ADMIN");
    }

    // ── Utilisateur non authentifié ────────────────────────────────────────

    [Fact]
    public async Task ShouldNotAddHeaders_WhenAnonymous()
    {
        var middleware = new JwtUserHeaderMiddleware(_ => Task.CompletedTask);
        var ctx = MakeAnonymousContext();

        await middleware.InvokeAsync(ctx);

        ctx.Request.Headers.ContainsKey("X-User-Id").Should().BeFalse();
        ctx.Request.Headers.ContainsKey("X-User-Roles").Should().BeFalse();
    }

    // ── Pas de roles ───────────────────────────────────────────────────────

    [Fact]
    public async Task ShouldNotAddRolesHeader_WhenUserHasNoRoles()
    {
        var middleware = new JwtUserHeaderMiddleware(_ => Task.CompletedTask);
        var ctx = MakeAuthenticatedContext("user-uuid-1"); // aucun rôle

        await middleware.InvokeAsync(ctx);

        ctx.Request.Headers.ContainsKey("X-User-Id").Should().BeTrue();
        ctx.Request.Headers.ContainsKey("X-User-Roles").Should().BeFalse();
    }

    // ── Appel au next ──────────────────────────────────────────────────────

    [Fact]
    public async Task ShouldAlwaysCallNext()
    {
        var nextCalled = false;
        var middleware = new JwtUserHeaderMiddleware(_ =>
        {
            nextCalled = true;
            return Task.CompletedTask;
        });

        await middleware.InvokeAsync(MakeAnonymousContext());

        nextCalled.Should().BeTrue();
    }
}