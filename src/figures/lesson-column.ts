import { createContext } from 'react';

/** Only the dedicated figure slot shares its otherwise unmeasured width. */
export const LessonFigureColumn = createContext<number | undefined>(undefined);
