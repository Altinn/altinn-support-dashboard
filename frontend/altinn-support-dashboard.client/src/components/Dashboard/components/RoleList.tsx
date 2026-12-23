import { Paragraph, Table } from "@digdir/designsystemet-react";

export interface RoleListItem {
  name?: string | null;
  code?: string | null;
}

interface RoleListProps {
  roles?: RoleListItem[];
  type: string;
}

const RoleList: React.FC<RoleListProps> = ({ roles, type }) => {
  return (
    <>
      {roles &&
        roles.length > 0 &&
        roles.map(({ name, code }, index) => {
          return (
            <Table.Row key={index}>
              <Table.Cell>{type}</Table.Cell>
              <Table.Cell>
                {/* Fall back to the code when the name is missing */}
                {name ?? code}
                {name && code && (
                  <Paragraph
                    data-size="sm"
                    style={{ color: "var(--ds-color-text-subtle)" }}
                  >
                    {code}
                  </Paragraph>
                )}
              </Table.Cell>
            </Table.Row>
          );
        })}
    </>
  );
};

export default RoleList;
