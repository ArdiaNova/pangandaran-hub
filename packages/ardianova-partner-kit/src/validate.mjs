import { readFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";

const unsafeKeys = new Set(["__proto__", "prototype", "constructor"]);
const supported = new Set([
  "$schema", "$id", "title", "description", "type", "properties", "required", "additionalProperties",
  "items", "enum", "const", "minimum", "maximum", "minLength", "maxLength", "minItems", "maxItems",
  "pattern", "format", "anyOf", "oneOf", "allOf",
]);
const plain = (v) => !!v && typeof v === "object" && !Array.isArray(v);

export class ValidationError extends Error {
  constructor(issues) {
    super(issues.join("\n"));
    this.name = "ValidationError";
    this.issues = issues;
  }
}

/** Refuses prototype-pollution keys at every depth before schema validation. */
export function assertSafeKeys(value, path = "data", depth = 0) {
  if (depth > 20) throw new ValidationError([`${path}: data nesting exceeds 20 levels`]);
  if (!value || typeof value !== "object") return;
  for (const [key, child] of Object.entries(value)) {
    if (unsafeKeys.has(key)) throw new ValidationError([`${path}: unsafe key ${JSON.stringify(key)}`]);
    assertSafeKeys(child, Array.isArray(value) ? `${path}[${key}]` : `${path}.${key}`, depth + 1);
  }
}

function schemaIssues(schema, path = "schema", depth = 0) {
  const issues = [];
  if (!plain(schema) || depth > 30) return [`${path}: invalid or too deeply nested schema`];
  for (const key of Object.keys(schema)) if (!supported.has(key)) issues.push(`${path}: unsupported schema keyword ${key}`);
  if (schema.properties) for (const [key, child] of Object.entries(schema.properties)) issues.push(...schemaIssues(child, `${path}.properties.${key}`, depth + 1));
  if (schema.items) issues.push(...schemaIssues(schema.items, `${path}.items`, depth + 1));
  for (const kind of ["anyOf", "oneOf", "allOf"]) if (schema[kind]) schema[kind].forEach((child, i) => issues.push(...schemaIssues(child, `${path}.${kind}[${i}]`, depth + 1)));
  return issues;
}

function matchesType(type, value) {
  if (type === "null") return value === null;
  if (type === "array") return Array.isArray(value);
  if (type === "object") return plain(value);
  if (type === "integer") return Number.isInteger(value);
  if (type === "number") return typeof value === "number" && Number.isFinite(value);
  return typeof value === type;
}

function checkFormat(format, value) {
  if (format === "date") return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
  if (format === "date-time") return /^\d{4}-\d{2}-\d{2}T/.test(value) && !Number.isNaN(Date.parse(value));
  if (format === "uri") {
    try { return ["http:", "https:"].includes(new URL(value).protocol); } catch { return false; }
  }
  return false;
}

function validateNode(schema, value, path, issues, depth) {
  if (depth > 30) return issues.push(`${path}: data exceeds validation depth`);
  if (schema.anyOf) {
    const matches = schema.anyOf.filter((candidate) => {
      const nested = [];
      validateNode(candidate, value, path, nested, depth + 1);
      return nested.length === 0;
    });
    if (!matches.length) issues.push(`${path}: does not match any allowed shape`);
    return;
  }
  if (schema.oneOf) {
    const count = schema.oneOf.filter((candidate) => {
      const nested = [];
      validateNode(candidate, value, path, nested, depth + 1);
      return nested.length === 0;
    }).length;
    if (count !== 1) issues.push(`${path}: must match exactly one allowed shape`);
    return;
  }
  if (schema.allOf) {
    for (const child of schema.allOf) validateNode(child, value, path, issues, depth + 1);
  }
  if (schema.type && !matchesType(schema.type, value)) {
    issues.push(`${path}: expected ${schema.type}`);
    return;
  }
  if (schema.const !== undefined && JSON.stringify(value) !== JSON.stringify(schema.const)) issues.push(`${path}: must equal ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.some((v) => JSON.stringify(v) === JSON.stringify(value))) issues.push(`${path}: is not an allowed value`);

  if (typeof value === "string") {
    if (value.length < (schema.minLength ?? 0)) issues.push(`${path}: shorter than ${schema.minLength}`);
    if (value.length > (schema.maxLength ?? Infinity)) issues.push(`${path}: longer than ${schema.maxLength}`);
    if (schema.pattern && !new RegExp(schema.pattern).test(value)) issues.push(`${path}: does not match required pattern`);
    if (schema.format && !checkFormat(schema.format, value)) issues.push(`${path}: invalid ${schema.format}`);
  }
  if (typeof value === "number") {
    if (value < (schema.minimum ?? -Infinity)) issues.push(`${path}: less than ${schema.minimum}`);
    if (value > (schema.maximum ?? Infinity)) issues.push(`${path}: greater than ${schema.maximum}`);
  }
  if (Array.isArray(value)) {
    if (value.length < (schema.minItems ?? 0)) issues.push(`${path}: fewer than ${schema.minItems} items`);
    if (value.length > (schema.maxItems ?? Infinity)) issues.push(`${path}: more than ${schema.maxItems} items`);
    value.forEach((item, i) => validateNode(schema.items, item, `${path}[${i}]`, issues, depth + 1));
  }
  if (plain(value)) {
    for (const key of schema.required || []) if (!Object.hasOwn(value, key)) issues.push(`${path}.${key}: required`);
    for (const [key, child] of Object.entries(value)) {
      if (!Object.hasOwn(schema.properties || {}, key)) {
        if (schema.additionalProperties === false) issues.push(`${path}.${key}: unexpected property`);
      } else validateNode(schema.properties[key], child, `${path}.${key}`, issues, depth + 1);
    }
  }
}

/** Returns { ok, issues } and never mutates the value. */
export function validate(schema, value) {
  const badSchema = schemaIssues(schema);
  if (badSchema.length) throw new ValidationError(badSchema);
  assertSafeKeys(value);
  const issues = [];
  validateNode(schema, value, "data", issues, 0);
  return { ok: issues.length === 0, issues };
}

export function assertValid(schema, value) {
  const result = validate(schema, value);
  if (!result.ok) throw new ValidationError(result.issues);
  return value;
}

export async function readJson(path) {
  return JSON.parse(await readFile(path, "utf8"), (key, value) => {
    if (unsafeKeys.has(key)) throw new ValidationError([`JSON contains unsafe key ${JSON.stringify(key)}`]);
    return value;
  });
}

async function main([schemaPath, dataPath]) {
  if (!schemaPath || !dataPath) {
    console.error("Usage: node src/validate.mjs <schema.json> <data.json>");
    return 2;
  }
  const [schema, data] = await Promise.all([readJson(schemaPath), readJson(dataPath)]);
  const result = validate(schema, data);
  if (!result.ok) {
    console.error(result.issues.join("\n"));
    return 1;
  }
  console.log(`PASS: ${dataPath}`);
  return 0;
}

if (import.meta.url === pathToFileURL(process.argv[1] || "").href) process.exitCode = await main(process.argv.slice(2));
