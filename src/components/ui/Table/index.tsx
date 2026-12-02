import React from 'react';
import './Table.css';

export interface TableProps extends React.TableHTMLAttributes<HTMLTableElement> {
  containerStyle?: React.CSSProperties;
  containerClassName?: string;
}

export const Table: React.FC<TableProps> = ({
  children,
  className = '',
  style,
  containerStyle,
  containerClassName = '',
  ...props
}) => {
  return (
    <div
      className={`ui-table-container ${containerClassName}`.trim()}
      style={containerStyle}
    >
      <table
        className={`ui-table ${className}`.trim()}
        style={style}
        {...props}
      >
        {children}
      </table>
    </div>
  );
};

export const TableHeader: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  children,
  className = '',
  style,
  ...props
}) => {
  return (
    <thead
      className={`ui-table-header ${className}`.trim()}
      style={style}
      {...props}
    >
      {children}
    </thead>
  );
};

export const TableBody: React.FC<React.HTMLAttributes<HTMLTableSectionElement>> = ({
  children,
  className = '',
  style,
  ...props
}) => {
  return (
    <tbody className={`ui-table-body ${className}`.trim()} style={style} {...props}>
      {children}
    </tbody>
  );
};

export interface TableRowProps extends React.HTMLAttributes<HTMLTableRowElement> {
  interactive?: boolean;
}

export const TableRow: React.FC<TableRowProps> = ({
  children,
  className = '',
  interactive = false,
  style,
  ...props
}) => {
  return (
    <tr
      className={`ui-table-row ${interactive ? 'ui-table-row-interactive' : ''} ${className}`.trim()}
      style={style}
      {...props}
    >
      {children}
    </tr>
  );
};

export interface TableHeadProps extends React.ThHTMLAttributes<HTMLTableCellElement> {
  /** Keeps a usable minimum column width when paired with ellipsis cells. */
  ellipsis?: boolean;
}

export const TableHead: React.FC<TableHeadProps> = ({
  children,
  className = '',
  ellipsis = false,
  style,
  ...props
}) => {
  return (
    <th
      className={`ui-table-head ${ellipsis ? 'ui-table-head-ellipsis' : ''} ${className}`.trim()}
      style={style}
      {...props}
    >
      {children}
    </th>
  );
};

export interface TableCellProps extends React.TdHTMLAttributes<HTMLTableCellElement> {
  /** Truncates overflowing cell content with an ellipsis instead of wrapping or expanding the table. */
  ellipsis?: boolean;
}

export const TableCell: React.FC<TableCellProps> = ({
  children,
  className = '',
  ellipsis = false,
  style,
  ...props
}) => {
  return (
    <td
      className={`ui-table-cell ${ellipsis ? 'ui-table-cell-ellipsis' : ''} ${className}`.trim()}
      style={style}
      {...props}
    >
      {children}
    </td>
  );
};

export default Table;
