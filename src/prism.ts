export const languages = [
  ["plaintext", "Plain text"],
  ["markup", "HTML/XML"],
  ["css", "CSS"],
  ["javascript", "JavaScript"],
  ["typescript", "TypeScript"],
  ["jsx", "JSX"],
  ["tsx", "TSX"],
  ["json", "JSON"],
  ["bash", "Bash"],
  ["python", "Python"],
  ["go", "Go"],
  ["rust", "Rust"],
  ["java", "Java"],
  ["c", "C"],
  ["cpp", "C++"],
  ["csharp", "C#"],
  ["sql", "SQL"],
  ["yaml", "YAML"],
  ["markdown", "Markdown"]
] as const;

const languageKeys = new Set<string>(languages.map(([key]) => key));

export function normalizeLanguage(value: unknown): string {
  if (typeof value !== "string") {
    return "plaintext";
  }

  return languageKeys.has(value) ? value : "plaintext";
}

export function languageLabel(key: string): string {
  return languages.find(([value]) => value === key)?.[1] ?? "Plain text";
}
