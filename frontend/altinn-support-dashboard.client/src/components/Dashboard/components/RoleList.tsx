import { Paragraph, Table } from "@digdir/designsystemet-react";

export interface RoleListItem {
  name: string;
  code?: string;
}

interface RoleListProps {
  roles?: (string | RoleListItem)[];
  type: string;
}

const RoleList: React.FC<RoleListProps> = ({ roles, type }) => {
  return (
    <>
      {roles &&
        roles.length > 0 &&
        roles.map((role, index) => {
          const { name, code } =
            typeof role === "string" ? { name: role, code: undefined } : role;
          return (
            <Table.Row key={index}>
              <Table.Cell>{type}</Table.Cell>
              <Table.Cell>
                {name}
                {code && (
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
