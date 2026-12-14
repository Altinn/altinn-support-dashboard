import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ContactInfoCell from "../../../../src/components/Dashboard/components/contacts/ContactInfoCell";
import { render, screen, waitFor } from "@testing-library/react";




let mockQuery = "";

vi.mock('../../../../src/stores/DashboardStore', () => ({
    useDashboardStore: vi.fn((selector) => {
        const state = { query: mockQuery };
        return selector ? selector(state) : state;
    }),
}));

vi.mock('../../../../src/components/Dashboard/utils/dateUtils', async (importOriginal) => {
    const actual = await importOriginal<
        typeof import('../../../../src/components/Dashboard/utils/dateUtils')
    >();
    return {
        ...actual,
        formatDate: vi.fn((date: string) => `Formatted: ${date}`),
    };
});

vi.mock('@digdir/designsystemet-react', () => ({
    //eslint-disable-next-line @typescript-eslint/no-explicit-any
    Tooltip: ({ children, content }: any) => (
        <div data-tooltip={content}>
            {children}
        </div>
    ),
    //eslint-disable-next-line @typescript-eslint/no-explicit-any
    Label: ({ children, className }: any) => (
        <span className={className}>{children}</span>
    ),
}));

describe('ContactInfoCell', () => {
    beforeEach(() => {
        vi.clearAllMocks();
        mockQuery = "";
    });

    it('should render contact text when contactLastChanged exists', () => {
        render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        expect(screen.getByText("Test Contact")).toBeInTheDocument();
    });

    it('should display formatted date in tooltip', () => {
        const { container } = render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );
        const tooltip = container.querySelector('[data-tooltip]');
        expect(tooltip).toHaveAttribute('data-tooltip', 'Dato endret: Formatted: 2026-01-01T12:00:00Z');
    });

    it('should apply bold class when contact matches userInput', async () => {
        mockQuery = "Test Contact";

        render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        await waitFor(() => {
            const label = screen.getByText("Test Contact");
            expect(label.className).toContain("bold");
        });
    });

    it('should apply bold class case-insensitively', async () => {
        mockQuery = "TEST CONTACT";

        render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        await waitFor(() => {
            const label = screen.getByText("Test Contact");
            expect(label.className).toContain("bold");
        });
    });

    it('should apply bold class ignoring spaces', async () => {
        mockQuery = "TestContact";

        render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        await waitFor(() => {
            const label = screen.getByText("Test Contact");
            expect(label.className).toContain("bold");
        });
    });

    it('should not apply bold class when search query does not match', () => {
        mockQuery = "Non-matching Query";

        render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        const label = screen.getByText("Test Contact");
        expect(label.className).not.toContain("bold");
    });

    it('should handle empty contact value', () => {
        const { container } = render(
            <ContactInfoCell
                contact=""
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        const label = container.querySelector('span');
        expect(label).toBeInTheDocument();
        expect(label).toHaveTextContent("");
    });

    it('should handle undefined contact value', () => {
        const { container } = render(
            <ContactInfoCell
                contact={undefined}
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        const label = container.querySelector('span');
        expect(label).toBeInTheDocument();
        expect(label).toHaveTextContent("");
    });

    it('should not render when contactLastChanged is missing', () => {
        const { container } = render(
            <ContactInfoCell
                contact="Test Contact"
            />
        );

        const label = container.querySelector('span');
        expect(label).not.toBeInTheDocument();
    });

    it('should update bold class when query changes', async () => {
        const { rerender } = render(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        let label = screen.getByText("Test Contact");
        expect(label.className).not.toContain("bold");

        mockQuery = "Test Contact";
        rerender(
            <ContactInfoCell
                contact="Test Contact"
                contactLastChanged="2026-01-01T12:00:00Z"
            />
        );

        await waitFor(() => {
            label = screen.getByText("Test Contact");
            expect(label.className).toContain("bold");
        });
    });

    describe('outdated highlighting', () => {
        beforeEach(() => {
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)); // 7 Dec 2026
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should apply outdated class when contact is older than 18 months', () => {
            render(
                <ContactInfoCell
                    contact="Old Contact"
                    contactLastChanged="2025-06-06T10:00:00"
                />
            );

            expect(screen.getByText("Old Contact").className).toContain("outdated");
        });

        it('should not apply outdated class when contact is exactly 18 months old', () => {
            render(
                <ContactInfoCell
                    contact="Borderline Contact"
                    contactLastChanged="2025-06-07T10:00:00"
                />
            );

            expect(screen.getByText("Borderline Contact").className).not.toContain("outdated");
        });

        it('should not apply outdated class when contact is recent', () => {
            render(
                <ContactInfoCell
                    contact="Fresh Contact"
                    contactLastChanged="2026-11-01T10:00:00"
                />
            );

            expect(screen.getByText("Fresh Contact").className).not.toContain("outdated");
        });

        it('should not apply outdated class for the 0001-01-01 placeholder date', () => {
            render(
                <ContactInfoCell
                    contact="Unknown Date"
                    contactLastChanged="0001-01-01T00:00:00"
                />
            );

            expect(screen.getByText("Unknown Date").className).not.toContain("outdated");
        });

        it('should mention the 18 month limit in the tooltip when outdated', () => {
            const { container } = render(
                <ContactInfoCell
                    contact="Old Contact"
                    contactLastChanged="2025-06-06T10:00:00"
                />
            );

            expect(container.querySelector('[data-tooltip]')).toHaveAttribute(
                'data-tooltip',
                'Dato endret: Formatted: 2025-06-06T10:00:00 (over 18 måneder siden)'
            );
        });

        it('should apply both bold and outdated classes when matching and outdated', () => {
            mockQuery = "Old Contact";

            render(
                <ContactInfoCell
                    contact="Old Contact"
                    contactLastChanged="2025-06-06T10:00:00"
                />
            );

            const label = screen.getByText("Old Contact");
            expect(label.className).toContain("bold");
            expect(label.className).toContain("outdated");
        });
    });
})