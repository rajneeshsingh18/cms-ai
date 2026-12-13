import type { TagWithCount } from './posts';

/**
 * The topics index (/topic): tags grouped by first letter, and the
 * find-as-you-type matching the index uses. Pure, so both are unit-tested
 * and the client component stays small.
 */

export interface TopicGroup {
  /** 'A'–'Z', or '#' for names that start with a digit or symbol. */
  letter: string;
  items: TagWithCount[];
}

/** Groups tags by first letter, A to Z; anything not starting with a letter goes under "#", first. */
export function groupByInitial(tags: readonly TagWithCount[]): TopicGroup[] {
  const groups = new Map<string, TagWithCount[]>();
  const sorted = [...tags].sort((a, b) => a.name.localeCompare(b.name, 'en', { sensitivity: 'base' }));
  for (const tag of sorted) {
    const initial = tag.name.charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(initial) ? initial : '#';
    groups.set(letter, [...(groups.get(letter) ?? []), tag]);
  }
  return [...groups.entries()]
    .sort(([a], [b]) => (a === '#' ? -1 : b === '#' ? 1 : a.localeCompare(b)))
    .map(([letter, items]) => ({ letter, items }));
}

/** The id of a letter's section, and so its jump link: letter-A … letter-other. */
export function anchorFor(letter: string): string {
  return `letter-${letter === '#' ? 'other' : letter}`;
}

/** Letters and digits only, lower case: "S23 Ultra" and "s23ultra" look the same to the finder. */
export function normalizeTopic(text: string): string {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
}

/** Whether a topic matches what was typed; blank matches everything. */
export function matchesTopic(name: string, query: string): boolean {
  const needle = normalizeTopic(query);
  return needle === '' || normalizeTopic(name).includes(needle);
}

/** The groups with only the topics that match, and no empty groups. */
export function filterGroups(groups: readonly TopicGroup[], query: string): TopicGroup[] {
  if (normalizeTopic(query) === '') return [...groups];
  return groups
    .map((group) => ({ letter: group.letter, items: group.items.filter((tag) => matchesTopic(tag.name, query)) }))
    .filter((group) => group.items.length > 0);
}

/** "51 topics", "1 topic". */
export function topicCount(count: number): string {
  return `${count} ${count === 1 ? 'topic' : 'topics'}`;
}
