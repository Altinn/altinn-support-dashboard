using System.Text.RegularExpressions;
using PhoneNumbers;

namespace altinn_support_dashboard.Server.Utils
{
    public static class PhoneNumberUtils
    {
        private static readonly PhoneNumberUtil PhoneUtil = PhoneNumberUtil.GetInstance();

        public static (string? CountryCode, string LocalNumber) SplitPhoneNumber(string phoneNumber)
        {
            var trimmedPhoneNumber = NormalizeInternationalPrefix(phoneNumber).Replace(" ", "");

            var plusMatch = Regex.Match(trimmedPhoneNumber, @"^\+\d{1,2}");
            if (plusMatch.Success)
            {
                return (plusMatch.Value, trimmedPhoneNumber[plusMatch.Length..]);
            }

            // "47" + 8 digits  without "+" or "00" -> Norwegian number with country code
            if (Regex.IsMatch(trimmedPhoneNumber, @"^47\d{8}$"))
            {
                return ("+47", trimmedPhoneNumber[2..]);
            }

            return (null, trimmedPhoneNumber);
        }

    public static string NormalizeInternationalPrefix(string phoneNumber)
        {
            var trimmed = phoneNumber.Trim();
            return trimmed.StartsWith("00") ? "+" + trimmed[2..] : trimmed;
        }

        public static bool IsLocalNorwegianNumber(string phoneNumber)
        {
            var (countryCode, localNumber) = SplitPhoneNumber(phoneNumber);
            return countryCode == null && Regex.IsMatch(localNumber, @"^\d{8}$");
        }

        public static bool MatchesLocalNumber(string localNumber, string? storedPhone, string? storedCountryCode = null)
        {
            if (string.IsNullOrWhiteSpace(storedPhone)) return false; 

            var stored = NormalizeInternationalPrefix(storedPhone).Replace(" ", "");
            if (!stored.StartsWith("+") && !string.IsNullOrEmpty(storedCountryCode))
            {
                stored = NormalizeInternationalPrefix(storedCountryCode) + stored;
            }
            if (stored.StartsWith("+47"))
            {
                stored = stored[3..]; 
            }
            return stored == localNumber;
        }

        /// <summary>
        /// Normalizes a recipient number and checks it with libphonenumber, like Notifications does.
        /// Returns the number in E.164 format if valid, otherwise returns null.
        /// Numbers that already start with + or 00 are not changed before the check, so foreign numbers keep working.
        /// </summary>
        public static string? ToValidE164Number(string input)
        {
            // Remove all whitespace (tabs, non-breaking spaces from pasting) before checking for 00
            var number = NormalizeInternationalPrefix(Regex.Replace(input, @"\s+", ""));

            if (!number.StartsWith('+'))
            {
                // No country code. Accept only "8 digits" or "47 + 8 digits", both treated as Norwegian
                var (_, localNumber) = SplitPhoneNumber(number);
                if (!IsLocalNorwegianNumber(localNumber))
                {
                    return null;
                }
                number = "+47" + localNumber;
            }

            try
            {
                var parsed = PhoneUtil.Parse(number, null);
                // E.164 has no extension, so a number with one would not reach Notifications as typed
                if (parsed.HasExtension || !PhoneUtil.IsValidNumber(parsed))
                {
                    return null;
                }
                return PhoneUtil.Format(parsed, PhoneNumberFormat.E164);
            }
            catch (NumberParseException)
            {
                return null;
            }
        }
    }
}