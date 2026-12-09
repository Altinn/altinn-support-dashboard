import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
    formatDate,
    isOlderThanMonths,
    OUTDATED_CONTACT_MONTHS,
} from "../../../src/components/Dashboard/utils/dateUtils";



describe('formatDate', () => {

    it('should format valid ISO date string', () => {
        const result = formatDate('2026-01-01T14:30:00');
        expect(result).toBe('01.01.2026, 14:30');
    });

    it('should return "-" for empty string', () => {
        const result = formatDate('');
        expect(result).toBe('-');
    });

    it('should return "Invalid Date" for invalid date string', () => {
        const result = formatDate('invalid-date-string');
        expect(result).toBe('Invalid Date');
    });

    it('should return "-" for dates starting with "0001-01-01"', () => {
        const result = formatDate('0001-01-01T00:00:00');
        expect(result).toBe('-');
    });

    it('should handle different valid date format', () => {
        const result = formatDate('2026/01/01 10:00:00');
        expect(result).toBe('01.01.2026, 10:00');
    });
})

describe("isOlderThanMonths", () => {
    beforeEach(() => {
        vi.useFakeTimers({ toFake: ["Date"] });
        vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)); // 7 Dec 2026, 12:00
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("should use 18 months as the outdated limit", () => {
        expect(OUTDATED_CONTACT_MONTHS).toBe(18);
    });

    it("should return false for a recent date", () => {
        expect(isOlderThanMonths("2026-11-01T10:00:00", 18)).toBe(false);
    });

    it("should return false for 17 months and 29 days", () => {
        expect(isOlderThanMonths("2025-06-08T10:00:00", 18)).toBe(false);
    });

    it("should return false for exactly 18 months", () => {
        expect(isOlderThanMonths("2025-06-07T10:00:00", 18)).toBe(false);
    });

    it("should return false for exactly 18 months even late in the day", () => {
        expect(isOlderThanMonths("2025-06-07T23:59:59", 18)).toBe(false);
    });

    it("should return true for 18 months and 1 day", () => {
        expect(isOlderThanMonths("2025-06-06T23:59:59", 18)).toBe(true);
    });

    it("should return true for a date many years ago", () => {
        expect(isOlderThanMonths("2019-03-15T08:00:00", 18)).toBe(true);
    });

    it("should not depend on the current time of day", () => {
        vi.setSystemTime(new Date(2026, 11, 7, 23, 59, 59));
        expect(isOlderThanMonths("2025-06-07T00:00:00", 18)).toBe(false);
    });

    it("should clamp to the last day of a shorter month", () => {
        vi.setSystemTime(new Date(2026, 7, 31, 12, 0, 0)); // 31 Aug 2026
        // 18 months back would be 31 Feb 2025, which is clamped to 28 Feb 2025
        expect(isOlderThanMonths("2025-02-28T10:00:00", 18)).toBe(false);
        expect(isOlderThanMonths("2025-02-27T10:00:00", 18)).toBe(true);
    });

    it("should return false for undefined", () => {
        expect(isOlderThanMonths(undefined, 18)).toBe(false);
    });

    it("should return false for empty string", () => {
        expect(isOlderThanMonths("", 18)).toBe(false);
    });

    it('should return false for the "0001-01-01" placeholder date', () => {
        expect(isOlderThanMonths("0001-01-01T00:00:00", 18)).toBe(false);
    });

    it("should return false for an invalid date string", () => {
        expect(isOlderThanMonths("invalid-date-string", 18)).toBe(false);
    });
});
