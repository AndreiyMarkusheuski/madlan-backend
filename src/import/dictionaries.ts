export const PROPERTY_TYPES: ReadonlySet<string> = new Set([
  'דירה',
  'דופלקס',
  'פנטהאוז',
  'דירת גן',
  'דירת גג',
  'בית פרטי',
]);
export const CONDITIONS: ReadonlySet<string> = new Set([
  'דורש שיפוץ',
  'חדש מקבלן',
  'שמור',
  'במצב טוב',
  'משופץ',
]);
export const SOURCES: ReadonlySet<string> = new Set(['רשות המסים', 'מתווך', 'בעל נכס']);

export const BOOLEAN_VALUES: ReadonlyMap<string, boolean> = new Map([
  ['כן', true],
  ['1', true],
  ['true', true],
  ['yes', true],
  ['לא', false],
  ['0', false],
  ['false', false],
  ['no', false],
]);

export const CITY_ALIASES: ReadonlyMap<string, string> = new Map([
  ['תל אביב', 'תל אביב-יפו'],
  ['תל אביב יפו', 'תל אביב-יפו'],
  ['תל אביב-יפו', 'תל אביב-יפו'],
  ['ת"א', 'תל אביב-יפו'],
  ['tel aviv-yafo', 'תל אביב-יפו'],
  ['ב״ש', 'באר שבע'],
  ['ב"ש', 'באר שבע'],
  ['באר שבע', 'באר שבע'],
  ['באר-שבע', 'באר שבע'],
  ['מודיעין', 'מודיעין-מכבים-רעות'],
  ['מודיעין מכבים רעות', 'מודיעין-מכבים-רעות'],
  ['מודיעין-מכבים-רעות', 'מודיעין-מכבים-רעות'],
  ['בית שמש', 'בית שמש'],
  ['בית-שמש', 'בית שמש'],
  ['ירושלים', 'ירושלים'],
  ['jerusalem', 'ירושלים'],
]);
