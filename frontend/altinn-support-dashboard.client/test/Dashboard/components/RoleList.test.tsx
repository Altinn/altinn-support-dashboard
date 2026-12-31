import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import RoleList from "../../../src/components/Dashboard/components/RoleList";





vi.mock("@digdir/designsystemet-react", () => ({
  Table: {
    Row: ({ children }: { children: React.ReactNode }) => <tr>{children}</tr>,
    Cell: ({ children }: { children: React.ReactNode }) => <td>{children}</td>,
  },
  Paragraph: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
}));


describe('RoleList', () => {
    it('should render roles with type', () => {
        const roles = [{ name: 'Admin' }, { name: 'User' }];
        render(<RoleList roles={roles} type="ERole" />);

        expect(screen.getByText('Admin')).toBeInTheDocument();
        expect(screen.getByText('User')).toBeInTheDocument();
        expect(screen.getAllByText('ERole').length).toBe(2);
    });

    it('should render single role', () => {
        const roles = [{ name: 'Admin' }];
        render(<RoleList roles={roles} type="ERole" />);

        expect(screen.getByText('Admin')).toBeInTheDocument();
        expect(screen.getByText('ERole')).toBeInTheDocument();
    });

    it('should render nothing when roles is undefined', () => {
        const { container } = render(<RoleList roles={undefined} type="ERole" />);

        expect(container.firstChild).toBeNull();
    });

    it('should render nothing when roles is empty array', () => {
        const { container } = render(<RoleList roles={[]} type="ERole" />);

        expect(screen.queryByText('ERole')).not.toBeInTheDocument();
        expect(container.firstChild).toBeNull();
    });

    it('should render Table.Row and Table.Cell components', () => {
        const roles = [{ name: 'Admin' }];
        const { container } = render(<RoleList roles={roles} type="ERole" />);

        expect(container.querySelector('tr')).toBeInTheDocument();
        expect(container.querySelectorAll('td').length).toBe(2);
    });

    it('should render the code under the name when a code is given', () => {
        render(
            <RoleList
                roles={[{ name: 'Lese post fra SvarUt', code: 'ksdigi-svarut-post' }]}
                type="Enkelrettighet"
            />
        );

        expect(screen.getByText('Lese post fra SvarUt')).toBeInTheDocument();
        expect(screen.getByText('ksdigi-svarut-post')).toBeInTheDocument();
    });

    it('should not render a code line for roles without a code', () => {
        const { container } = render(<RoleList roles={[{ name: 'Admin' }]} type="ERole" />);

        expect(container.querySelector('p')).not.toBeInTheDocument();
    });

    it('should show the code once, without a code line, when the name is missing', () => {
        const { container } = render(
            <RoleList roles={[{ name: null, code: 'unknown-resource' }]} type="Enkelrettighet" />
        );

        expect(screen.getAllByText('unknown-resource')).toHaveLength(1);
        expect(container.querySelector('p')).not.toBeInTheDocument();
    });
})
