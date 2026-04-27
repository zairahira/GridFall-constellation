import type { LevelDefinition } from '../engine';
import tutorial01 from './data/tutorial-01.json';
import tutorial02 from './data/tutorial-02.json';
import tutorial03 from './data/tutorial-03.json';
import tutorial04 from './data/tutorial-04.json';
import tutorial05 from './data/tutorial-05.json';
import tutorial06 from './data/tutorial-06.json';
import tutorial07 from './data/tutorial-07.json';
import tutorial08 from './data/tutorial-08.json';
import { normalizeLevelDefinition } from './validation';

export const starterLevels: LevelDefinition[] = [
  normalizeLevelDefinition(tutorial01, 'tutorial-01'),
  normalizeLevelDefinition(tutorial02, 'tutorial-02'),
  normalizeLevelDefinition(tutorial03, 'tutorial-03'),
  normalizeLevelDefinition(tutorial04, 'tutorial-04'),
  normalizeLevelDefinition(tutorial05, 'tutorial-05'),
  normalizeLevelDefinition(tutorial06, 'tutorial-06'),
  normalizeLevelDefinition(tutorial07, 'tutorial-07'),
  normalizeLevelDefinition(tutorial08, 'tutorial-08'),
];

export { normalizeLevelDefinition } from './validation';
