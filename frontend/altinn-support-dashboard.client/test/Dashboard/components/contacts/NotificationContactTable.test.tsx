import { afterEach, beforeEach, describe, vi, it, expect } from "vitest";
import NotificationContactTable from "../../../../src/components/Dashboard/components/contacts/NotificationContactTable";
import { NotificationAdresses } from "../../../../src/models/models";
import { render, screen } from "@testing-library/react";



vi.mock('../../../../src/components/Dashboard/utils/dateUtils', async (importOriginal) => {
    const actual = await importOriginal<
        typeof import('../../../../src/components/Dashboard/utils/dateUtils')
    >();
    return {
        ...actual,
        formatDate: vi.fn((date: string) => date ? `Formatted: ${date}` : ''),
    };
});

vi.mock('../../../../src/components/Dashboard/components/contacts/NotificationContactCell', () => ({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    default: ({ contact, field, isOutdated }: any) => (
        <td data-testid={`cell-${field}`} data-outdated={String(!!isOutdated)}>
            {contact[field] || 'N/A'}
        </td>
    ),
}));

vi.mock('@digdir/designsystemet-react', () => ({
    Table: Object.assign(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        ({ children, className }: any) => (
            <table className={className}>{children}</table>
        ),
        {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            Head: ({ children }: any) => <thead>{children}</thead>,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            Body: ({ children }: any) => <tbody>{children}</tbody>,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            Row: ({ children }: any) => <tr>{children}</tr>,
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            HeaderCell: ({ children, className }: any) => (
                <th className={className}>{children}</th>
            ),
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            Cell: ({ children, colSpan, className }: any) => (
                <td colSpan={colSpan} className={className}>{children}</td>
            ),
        }
    ),
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    Paragraph: ({ children, className }: any) => (
        <p className={className}>{children}</p>
    ),
}));

describe('NotificationContactTable', () => {
    const mockContacts: NotificationAdresses[] = [
        {
            notificationAddressId: 1,
            email: "test@test.no",
            phone: "12345678",
            countryCode: "+47",
            lastChanged: "2026-01-01T12:00:00Z",
            sourceOrgNumber: "123456789",
            requestedOrgNumber: "123456789",
        },
        {
            notificationAddressId: 2,
            email: "test@eksempel.no",
            phone: "87654321",
            countryCode: "+47",
            lastChanged: "2026-02-01T12:00:00Z",
            sourceOrgNumber: "123456789",
            requestedOrgNumber: "123456789",
        }
    ];

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should render table with title headers', () => {
        render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={mockContacts}
            />
        );

        expect(screen.getByText('E-post')).toBeInTheDocument();
        expect(screen.getByText('Endret e-post')).toBeInTheDocument();
    });

    it('should render contacts that have the specified field', () => {
        render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={mockContacts}
            />
        );

        expect(screen.getAllByTestId('cell-email')).toHaveLength(2);
    });
    
    it('should render formatted changed date for each contact', () => {
        render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={mockContacts}
            />
        );

        expect(screen.getByText('Formatted: 2026-01-01T12:00:00Z')).toBeInTheDocument();
        expect(screen.getByText('Formatted: 2026-02-01T12:00:00Z')).toBeInTheDocument();
    })

    it('should filter out contacts without the specified field', () => {
        const contactsWithMissing: NotificationAdresses[] = [
            {
                notificationAddressId: 1,
                email: "test@test.no",
                phone: "",
                lastChanged: "2026-01-01T12:00:00Z",
                sourceOrgNumber: "123456789",
                requestedOrgNumber: "123456789",
            },
            {
                notificationAddressId: 2,
                email: "",
                phone: "87654321",
                lastChanged: "2026-02-01T12:00:00Z",
                sourceOrgNumber: "123456789",
                requestedOrgNumber: "123456789",
            }
        ];

        render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={contactsWithMissing}
            />
        );
        expect(screen.queryAllByTestId('cell-email')).toHaveLength(1);
    });

    it('should render empty message cell when no contacts have the specified field', () => {
        const contactsWithMissing: NotificationAdresses[] = [
            {
                notificationAddressId: 1,
                email: "",
                phone: "12345678",
                lastChanged: "2026-01-01T12:00:00Z",
                sourceOrgNumber: "123456789",
                requestedOrgNumber: "123456789",
            },
        ];

        const { container } = render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={contactsWithMissing}
            />
        );

        expect(container.querySelector('td[colspan="2"]')).toBeInTheDocument();
    });

    it('should render empty message cell when contacts array is empty', () => {
        const { container } = render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={[]}
            />
        );

        expect(container.querySelector('td[colspan="2"]')).toBeInTheDocument();
    });

    it('should handle undefined contacts array', () => {
        const { container } = render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                //eslint-disable-next-line @typescript-eslint/no-explicit-any
                contacts={undefined as any}
            />
        );

        expect(container.querySelector('td[colspan="2"]')).toBeInTheDocument();
    });

    it('should render phone field when specified', () => {
        render(
            <NotificationContactTable
                title="Mobilnummer"
                field="phone"
                changedField="lastChanged"
                contacts={mockContacts}
            />
        );

        expect(screen.getAllByTestId('cell-phone')).toHaveLength(2);
        expect(screen.getByText('Mobilnummer')).toBeInTheDocument();
        expect(screen.getByText('Endret mobilnummer')).toBeInTheDocument();
    });

    it('should pass correct field to NotificationContactCell', () => {
        render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={mockContacts}
            />
        );

        const emailCells = screen.getAllByTestId('cell-email');
        expect(emailCells).toHaveLength(2);
        expect(emailCells[0]).toHaveTextContent('test@test.no');
        expect(emailCells[1]).toHaveTextContent('test@eksempel.no');
    });

    it('should render colSpan 2 for empty message cell', () => {
        const { container } = render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                contacts={[]}
            />
        );

        const emptyCell = container.querySelector('td[colspan="2"]');
        expect(emptyCell).toBeInTheDocument();
        expect(emptyCell).toHaveAttribute('colspan', '2');
    });

    it('should handle null contacts array', () => {
        const { container } = render(
            <NotificationContactTable
                title="E-post"
                field="email"
                changedField="lastChanged"
                //eslint-disable-next-line @typescript-eslint/no-explicit-any
                contacts={null as any}
            />
        );

        expect(container.querySelector('td[colspan="2"]')).toBeInTheDocument();
    })

    describe('outdated highlighting', () => {
        const baseContact = {
            phone: "12345678",
            countryCode: "+47",
            sourceOrgNumber: "123456789",
            requestedOrgNumber: "123456789",
        };

        const mixedContacts: NotificationAdresses[] = [
            {
                ...baseContact,
                notificationAddressId: 1,
                email: "old@test.no",
                lastChanged: "2025-06-06T10:00:00", // 18 months + 1 day
            },
            {
                ...baseContact,
                notificationAddressId: 2,
                email: "fresh@test.no",
                lastChanged: "2026-11-01T10:00:00",
            },
        ];

        beforeEach(() => {
            vi.useFakeTimers({ toFake: ["Date"] });
            vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0)); // 7 Dec 2026
        });

        afterEach(() => {
            vi.useRealTimers();
        });

        it('should pass isOutdated to the cell based on lastChanged', () => {
            render(
                <NotificationContactTable
                    title="E-post"
                    field="email"
                    changedField="lastChanged"
                    contacts={mixedContacts}
                />
            );

            const cells = screen.getAllByTestId('cell-email');
            expect(cells[0]).toHaveAttribute('data-outdated', 'true');
            expect(cells[1]).toHaveAttribute('data-outdated', 'false');
        });

        it('should apply outdated class to the date cell only for old addresses', () => {
            render(
                <NotificationContactTable
                    title="E-post"
                    field="email"
                    changedField="lastChanged"
                    contacts={mixedContacts}
                />
            );

            expect(screen.getByText('Formatted: 2025-06-06T10:00:00').className).toContain('outdated');
            expect(screen.getByText('Formatted: 2026-11-01T10:00:00').className).not.toContain('outdated');
        });

        it('should not mark an address that is exactly 18 months old', () => {
            render(
                <NotificationContactTable
                    title="E-post"
                    field="email"
                    changedField="lastChanged"
                    contacts={[
                        { ...mixedContacts[0], lastChanged: "2025-06-07T10:00:00" },
                    ]}
                />
            );

            expect(screen.getByTestId('cell-email')).toHaveAttribute('data-outdated', 'false');
        });
    });
})