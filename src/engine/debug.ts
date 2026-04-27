import type { Cell } from './types';

const NORMAL_CODE_BY_COLOR = {
  blue: 'b',
  green: 'g',
  purple: 'p',
  yellow: 'y',
  red: 'r',
} as const;

export const cellToCode = (cell: Cell): string => {
  if (cell.type === 'empty') {
    return '·';
  }

  if (cell.type === 'stone') {
    return 's';
  }

  return cell.frozen ? `f${NORMAL_CODE_BY_COLOR[cell.color]}` : NORMAL_CODE_BY_COLOR[cell.color];
};

