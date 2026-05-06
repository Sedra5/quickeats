using System.Security.Claims;

namespace QuickEats.Gateway.Middleware;

public class JwtUserHeaderMiddleware
{
    private readonly RequestDelegate _next;

    public JwtUserHeaderMiddleware(RequestDelegate next) => _next = next;

    public async Task InvokeAsync(HttpContext context)
    {
        if (context.User.Identity?.IsAuthenticated == true)
        {
            var userId = context.User.FindFirst(ClaimTypes.NameIdentifier)?.Value
                      ?? context.User.FindFirst("sub")?.Value;

            var roles = context.User
                .FindAll(c => c.Type == ClaimTypes.Role || c.Type == "roles")
                .Select(c => c.Value)
                .ToList();

            if (!string.IsNullOrEmpty(userId))
                context.Request.Headers["X-User-Id"] = userId;

            if (roles.Count > 0)
                context.Request.Headers["X-User-Roles"] = string.Join(",", roles);
        }

        await _next(context);
    }
}