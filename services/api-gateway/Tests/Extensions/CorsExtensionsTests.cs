using FluentAssertions;
using QuickEats.Gateway.Extensions;

namespace QuickEats.Gateway.Tests.Extensions;

public class CorsExtensionsTests
{
    [Fact]
    public void PolicyName_ShouldBe_GatewayCors()
    {
        CorsExtensions.PolicyName.Should().Be("GatewayCors");
    }
}