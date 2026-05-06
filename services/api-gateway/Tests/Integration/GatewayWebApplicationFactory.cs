using System.Security.Cryptography;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace QuickEats.Gateway.Tests.Integration;

public class GatewayWebApplicationFactory : WebApplicationFactory<Program>
{
    // Clé RSA générée une seule fois pour toute la suite de tests
    public static readonly RSA TestRsa = RSA.Create(2048);

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        var pubKeyPath = Path.GetTempFileName();
        File.WriteAllText(pubKeyPath, TestRsa.ExportSubjectPublicKeyInfoPem());

        // Force la variable d'environnement pour que JwtExtensions la lise en priorité
        Environment.SetEnvironmentVariable("JWT_PUBLIC_KEY_PATH", pubKeyPath);

        builder.UseSetting("Services:AuthService", "http://localhost:1");
        builder.UseSetting("Services:OrderService", "http://localhost:1");
        builder.UseSetting("Services:RestaurantService", "http://localhost:1");
        builder.UseSetting("Services:KitchenService", "http://localhost:1");
        builder.UseSetting("Services:DeliveryService", "http://localhost:1");
    }

    // Génère un JWT RS256 signé avec la clé de test
    public string GenerateJwt(
        string userId  = "test-user-id",
        string email   = "test@quickeats.com",
        string[] roles = null!)
    {
        roles ??= ["CLIENT"];

        var handler    = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
        var signingKey = new Microsoft.IdentityModel.Tokens.RsaSecurityKey(TestRsa);
        var creds      = new Microsoft.IdentityModel.Tokens.SigningCredentials(
            signingKey,
            Microsoft.IdentityModel.Tokens.SecurityAlgorithms.RsaSha256);

        var claims = new List<System.Security.Claims.Claim>
        {
            new("sub",   userId),
            new("email", email),
        };
        claims.AddRange(roles.Select(r => new System.Security.Claims.Claim("roles", r)));

        var token = new System.IdentityModel.Tokens.Jwt.JwtSecurityToken(
            claims:   claims,
            expires:  DateTime.UtcNow.AddHours(1),
            signingCredentials: creds);

        return handler.WriteToken(token);
    }

    // JWT expiré pour tester le rejet
    public string GenerateExpiredJwt()
    {
        var handler    = new System.IdentityModel.Tokens.Jwt.JwtSecurityTokenHandler();
        var signingKey = new Microsoft.IdentityModel.Tokens.RsaSecurityKey(TestRsa);
        var creds      = new Microsoft.IdentityModel.Tokens.SigningCredentials(
            signingKey,
            Microsoft.IdentityModel.Tokens.SecurityAlgorithms.RsaSha256);

        var token = new System.IdentityModel.Tokens.Jwt.JwtSecurityToken(
            claims:   [new("sub", "user")],
            expires:  DateTime.UtcNow.AddHours(-1), 
            signingCredentials: creds);

        return handler.WriteToken(token);
    }
}