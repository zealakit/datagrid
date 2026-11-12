import {
  DEPARTMENTS,
  EMPLOYMENT_STATUSES,
  ROLES,
  SKILLS,
  type Employee,
  type Skill,
} from "./model";

const FIRST_NAMES = [
  "Ada",
  "Grace",
  "Linus",
  "Margaret",
  "Alan",
  "Barbara",
  "Edsger",
  "Katherine",
  "Dennis",
  "Radia",
  "Tim",
  "Anita",
  "Ken",
  "Frances",
  "Guido",
  "Shafi",
  "Vint",
  "Sophie",
  "Leslie",
  "Jean",
] as const;

const LAST_NAMES = [
  "Lovelace",
  "Hopper",
  "Torvalds",
  "Hamilton",
  "Turing",
  "Liskov",
  "Dijkstra",
  "Johnson",
  "Ritchie",
  "Perlman",
  "Berners-Lee",
  "Borg",
  "Thompson",
  "Allen",
  "Rossum",
  "Goldwasser",
  "Cerf",
  "Wilson",
  "Lamport",
  "Bartik",
] as const;

const ROW_COUNT = 100;
const DAY_MS = 86_400_000;
const JOIN_DATE_EPOCH = Date.UTC(2016, 0, 4);
const JOIN_DATE_SPAN_DAYS = 3200;

/** Small deterministic PRNG so every reload shows the same dataset. */
function createRandom(seed: number): () => number {
  let state = seed % 4294967296;

  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
}

function pick<T>(values: readonly T[], random: number): T {
  const value = values[Math.floor(random * values.length) % values.length];

  if (value === undefined) {
    throw new Error("Cannot pick from an empty list");
  }

  return value;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
}

function uniqueSkills(random: () => number): Skill[] {
  const count = 1 + Math.floor(random() * 3);
  const picked: Skill[] = [];

  while (picked.length < count) {
    const skill = pick(SKILLS, random());

    if (!picked.includes(skill)) {
      picked.push(skill);
    }
  }

  return picked;
}

function isoDate(epochMs: number): string {
  return new Date(epochMs).toISOString().slice(0, 10);
}

/**
 * Builds the ~100-row demo dataset. Values are stable across reloads, which
 * keeps browser tests deterministic.
 */
export function createEmployees(): Employee[] {
  const random = createRandom(20261110);

  return Array.from({ length: ROW_COUNT }, (_unused, index) => {
    const id = index + 1;
    const firstName = pick(FIRST_NAMES, random());
    const lastName = pick(LAST_NAMES, random());
    const department = pick(DEPARTMENTS, random());
    const role = pick(ROLES, random());
    const joinOffset = Math.floor(random() * JOIN_DATE_SPAN_DAYS);

    return {
      id,
      name: `${firstName} ${lastName}`,
      age: 22 + Math.floor(random() * 32),
      email: `${slugify(firstName)}.${slugify(lastName)}@example.com`,
      role,
      skills: uniqueSkills(random),
      department,
      status: pick(EMPLOYMENT_STATUSES, random()),
      joinDate: isoDate(JOIN_DATE_EPOCH + joinOffset * DAY_MS),
      salary: 58_000 + Math.floor(random() * 120) * 500,
      active: random() > 0.22,
    };
  });
}
