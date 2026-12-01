using System.Security.Cryptography;
using System.Text;

namespace SmartFarm.Api.Common;

public static class SecurityHelper
{
    /// <summary>Sinh chuỗi ngẫu nhiên an toàn (base64url)</summary>
    public static string GenerateToken(int bytes = 32)
    {
        var buffer = RandomNumberGenerator.GetBytes(bytes);
        return Convert.ToBase64String(buffer).TrimEnd('=').Replace('+', '-').Replace('/', '_');
    }

    public static string Sha256(string value)
    {
        var hash = SHA256.HashData(Encoding.UTF8.GetBytes(value));
        return Convert.ToHexString(hash);
    }

    /// <summary>So sánh hash hằng thời gian để tránh timing attack</summary>
    public static bool HashEquals(string? expectedHash, string providedValue)
    {
        if (string.IsNullOrEmpty(expectedHash)) return false;
        var a = Encoding.ASCII.GetBytes(expectedHash);
        var b = Encoding.ASCII.GetBytes(Sha256(providedValue));
        return CryptographicOperations.FixedTimeEquals(a, b);
    }
}
