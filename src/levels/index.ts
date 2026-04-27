import type { LevelDefinition } from '../engine';
import level01 from './data/level-01.json';
import level02 from './data/level-02.json';
import level03 from './data/level-03.json';
import level04 from './data/level-04.json';
import level05 from './data/level-05.json';
import level06 from './data/level-06.json';
import level07 from './data/level-07.json';
import level08 from './data/level-08.json';
import level09 from './data/level-09.json';
import level10 from './data/level-10.json';
import level11 from './data/level-11.json';
import level12 from './data/level-12.json';
import level13 from './data/level-13.json';
import level14 from './data/level-14.json';
import level15 from './data/level-15.json';
import level16 from './data/level-16.json';
import level17 from './data/level-17.json';
import level18 from './data/level-18.json';
import level19 from './data/level-19.json';
import level20 from './data/level-20.json';
import { normalizeLevelDefinition } from './validation';

export const starterLevels: LevelDefinition[] = [
  normalizeLevelDefinition(level01, 'level-01'),
  normalizeLevelDefinition(level02, 'level-02'),
  normalizeLevelDefinition(level03, 'level-03'),
  normalizeLevelDefinition(level04, 'level-04'),
  normalizeLevelDefinition(level05, 'level-05'),
  normalizeLevelDefinition(level06, 'level-06'),
  normalizeLevelDefinition(level07, 'level-07'),
  normalizeLevelDefinition(level08, 'level-08'),
  normalizeLevelDefinition(level09, 'level-09'),
  normalizeLevelDefinition(level10, 'level-10'),
  normalizeLevelDefinition(level11, 'level-11'),
  normalizeLevelDefinition(level12, 'level-12'),
  normalizeLevelDefinition(level13, 'level-13'),
  normalizeLevelDefinition(level14, 'level-14'),
  normalizeLevelDefinition(level15, 'level-15'),
  normalizeLevelDefinition(level16, 'level-16'),
  normalizeLevelDefinition(level17, 'level-17'),
  normalizeLevelDefinition(level18, 'level-18'),
  normalizeLevelDefinition(level19, 'level-19'),
  normalizeLevelDefinition(level20, 'level-20'),
];

export { normalizeLevelDefinition } from './validation';
