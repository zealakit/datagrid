/**
 * Single shared mock dataset for the documentation examples.
 *
 * Every example renders these employees (or a subset of their fields), so the
 * docs stay small and demos stay consistent. Rows are readonly; examples keep
 * their own state and apply changes through `applyEmployeeChange`.
 */

export const ROLES = [
  "Engineer",
  "Designer",
  "Product Manager",
  "Data Analyst",
  "Support Lead",
] as const;

export const DEPARTMENTS = [
  "Engineering",
  "Design",
  "Product",
  "Data",
  "Customer Success",
] as const;

export const STATUSES = ["Active", "On leave", "Contract", "Probation"] as const;

export const SKILLS = [
  "React",
  "TypeScript",
  "Node.js",
  "SQL",
  "Figma",
  "GraphQL",
  "Python",
  "Kubernetes",
] as const;

export type Role = (typeof ROLES)[number];
export type Department = (typeof DEPARTMENTS)[number];
export type Status = (typeof STATUSES)[number];
export type Skill = (typeof SKILLS)[number];

export type Employee = {
  readonly id: number;
  readonly name: string;
  readonly age: number | null;
  readonly email: string;
  readonly role: Role | "";
  readonly skills: readonly Skill[];
  readonly department: Department | "";
  readonly status: Status | "";
  readonly joinDate: string;
  readonly salary: number | null;
  readonly active: boolean;
};

export const EMPLOYEES: readonly Employee[] = [
  {
    id: 1,
    name: "Radia Perlman",
    age: 34,
    email: "radia.perlman@example.com",
    role: "Designer",
    skills: ["Figma", "React"],
    department: "Design",
    status: "Probation",
    joinDate: "2022-03-14",
    salary: 98000,
    active: true,
  },
  {
    id: 2,
    name: "Dennis Thompson",
    age: 41,
    email: "dennis.thompson@example.com",
    role: "Support Lead",
    skills: ["SQL", "Python", "Node.js"],
    department: "Customer Success",
    status: "On leave",
    joinDate: "2019-07-02",
    salary: 112000,
    active: false,
  },
  {
    id: 3,
    name: "Anita Borg",
    age: 29,
    email: "anita.borg@example.com",
    role: "Engineer",
    skills: ["TypeScript", "React", "GraphQL"],
    department: "Engineering",
    status: "Active",
    joinDate: "2021-11-08",
    salary: 128000,
    active: true,
  },
  {
    id: 4,
    name: "Ken Thompson",
    age: 47,
    email: "ken.thompson@example.com",
    role: "Data Analyst",
    skills: ["Python", "SQL"],
    department: "Data",
    status: "Contract",
    joinDate: "2020-01-20",
    salary: 105000,
    active: true,
  },
  {
    id: 5,
    name: "Grace Hopper",
    age: 38,
    email: "grace.hopper@example.com",
    role: "Product Manager",
    skills: ["Figma", "SQL", "React"],
    department: "Product",
    status: "Active",
    joinDate: "2018-05-11",
    salary: 141000,
    active: true,
  },
  {
    id: 6,
    name: "Linus Torvalds",
    age: 44,
    email: "linus.torvalds@example.com",
    role: "Engineer",
    skills: ["Kubernetes", "Python", "Node.js"],
    department: "Engineering",
    status: "Active",
    joinDate: "2017-09-30",
    salary: 156000,
    active: true,
  },
  {
    id: 7,
    name: "Margaret Hamilton",
    age: 36,
    email: "margaret.hamilton@example.com",
    role: "Engineer",
    skills: ["TypeScript", "Node.js"],
    department: "Engineering",
    status: "Active",
    joinDate: "2019-12-01",
    salary: 134000,
    active: true,
  },
  {
    id: 8,
    name: "Ada Lovelace",
    age: 31,
    email: "ada.lovelace@example.com",
    role: "Data Analyst",
    skills: ["Python", "SQL", "GraphQL"],
    department: "Data",
    status: "Probation",
    joinDate: "2023-02-17",
    salary: 96000,
    active: true,
  },
  {
    id: 9,
    name: "Barbara Liskov",
    age: 42,
    email: "barbara.liskov@example.com",
    role: "Designer",
    skills: ["Figma", "TypeScript"],
    department: "Design",
    status: "Contract",
    joinDate: "2021-04-09",
    salary: 118000,
    active: false,
  },
  {
    id: 10,
    name: "Edsger Dijkstra",
    age: 39,
    email: "edsger.dijkstra@example.com",
    role: "Support Lead",
    skills: ["SQL", "Node.js"],
    department: "Customer Success",
    status: "Active",
    joinDate: "2020-08-22",
    salary: 109000,
    active: true,
  },
  {
    id: 11,
    name: "Katherine Johnson",
    age: 33,
    email: "katherine.johnson@example.com",
    role: "Product Manager",
    skills: ["Figma", "SQL"],
    department: "Product",
    status: "On leave",
    joinDate: "2022-10-03",
    salary: 124000,
    active: true,
  },
  {
    id: 12,
    name: "Alan Turing",
    age: 45,
    email: "alan.turing@example.com",
    role: "Engineer",
    skills: ["Kubernetes", "TypeScript", "Python"],
    department: "Engineering",
    status: "Active",
    joinDate: "2016-06-15",
    salary: 162000,
    active: true,
  },
];

export function readSkills(value: unknown): Skill[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.filter((entry): entry is Skill =>
    (SKILLS as readonly string[]).includes(String(entry)),
  );
}

function asRole(value: unknown): Role | "" {
  return (ROLES as readonly string[]).includes(String(value)) ? (value as Role) : "";
}

function asDepartment(value: unknown): Department | "" {
  return (DEPARTMENTS as readonly string[]).includes(String(value)) ? (value as Department) : "";
}

function asStatus(value: unknown): Status | "" {
  return (STATUSES as readonly string[]).includes(String(value)) ? (value as Status) : "";
}

function asNullableNumber(value: unknown): number | null | undefined {
  if (value == null || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : undefined;
}

export type EmployeeCellChange = {
  readonly cell: {
    readonly rowId: number;
    readonly columnId: string;
  };
  readonly value: unknown;
};

/** Applies one committed cell change without mutating the shared rows. */
export function applyEmployeeChange(
  rows: readonly Employee[],
  change: EmployeeCellChange,
): readonly Employee[] {
  return rows.map((row) => {
    if (row.id !== change.cell.rowId) {
      return row;
    }

    switch (change.cell.columnId) {
      case "name":
        return { ...row, name: String(change.value ?? "") };
      case "age": {
        const age = asNullableNumber(change.value);
        return age === undefined ? row : { ...row, age };
      }
      case "email":
        return { ...row, email: String(change.value ?? "") };
      case "role":
        return { ...row, role: asRole(change.value) };
      case "skills":
        return { ...row, skills: readSkills(change.value) };
      case "department":
        return { ...row, department: asDepartment(change.value) };
      case "status":
        return { ...row, status: asStatus(change.value) };
      case "joinDate":
        return { ...row, joinDate: String(change.value ?? "") };
      case "salary": {
        const salary = asNullableNumber(change.value);
        return salary === undefined ? row : { ...row, salary };
      }
      case "active":
        return { ...row, active: change.value === true };
      default:
        return row;
    }
  });
}

export function applyEmployeeChanges(
  rows: readonly Employee[],
  changes: readonly EmployeeCellChange[],
): readonly Employee[] {
  return changes.reduce((next, change) => applyEmployeeChange(next, change), rows);
}

/** Search used by the full-featured demo's toolbar. */
export function matchesEmployeeQuery(row: Employee, query: string): boolean {
  if (!query) {
    return true;
  }

  const haystack = [row.name, row.email, row.role, row.department, row.status, ...row.skills]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}
