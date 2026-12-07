import { parseAsString, parseAsStringLiteral } from 'nuqs';

import { KOMIKU_SORT_OPTIONS, SOURCES } from '~/lib/komiku';
import { searchParser } from '~/lib/parser';

/* Client-side URL state (nuqs); kept out of ~/lib/komiku, which the server
   router imports too. */

/** URL state of the Komiku explore tab; names match the API's params. */
export const komikuExploreParsers = {
  ...searchParser,
  orderby: parseAsStringLiteral(
    KOMIKU_SORT_OPTIONS.map((option) => option.value),
  ).withDefault('modified'),
  tipe: parseAsString,
  statusmanga: parseAsString,
  genreutama: parseAsString,
  genre: parseAsString,
  other: parseAsString,
};

export const sourceParser = {
  source: parseAsStringLiteral(SOURCES).withDefault('shinigami'),
};
