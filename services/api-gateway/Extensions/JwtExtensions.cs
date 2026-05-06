using System.Security.Cryptography;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.IdentityModel.Tokens;

namespace QuickEats.Gateway.Extensions;

public static class JwtAuthExtensions
{
    public static IServiceCollection AddGatewayJwt(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        var publicKeyPath = Environment.GetEnvironmentVariable("JWT_PUBLIC_KEY_PATH")
            ?? configuration["JWT_PUBLIC_KEY_PATH"]
            ?? "../../keys/public.pem";

        var rsa = RSA.Create();
        rsa.ImportFromPem(File.ReadAllText(publicKeyPath).AsSpan());
        var rsaKey = new RsaSecurityKey(rsa);

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(options =>
            {
                options.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = rsaKey,
                    ValidateIssuer = false,
                    ValidateAudience = false,
                    ValidateLifetime = true,
                    ClockSkew = TimeSpan.Zero,
                };

                // Support JWT dans le query string pour SignalR
                options.Events = new JwtBearerEvents
                {
                    OnMessageReceived = context =>
                    {
                        var accessToken = context.Request.Query["access_token"];
                        var path = context.HttpContext.Request.Path;
                        if (!string.IsNullOrEmpty(accessToken)
                            && path.StartsWithSegments("/hubs"))
                        {
                            context.Token = accessToken;
                        }
                        return Task.CompletedTask;
                    }
                };
            });

        services.AddAuthorization(options =>
        {
            options.AddPolicy("auth-policy", policy => policy.RequireAuthenticatedUser());
            options.AddPolicy("kitchen-policy", policy => policy.RequireRole("RESTAURANT_MANAGER", "ADMIN"));
            options.AddPolicy("delivery-policy", policy => policy.RequireRole("DELIVERY_PERSON", "ADMIN"));
        });
        return services;
    }
}
